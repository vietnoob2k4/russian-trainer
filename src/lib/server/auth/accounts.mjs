import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { covers, hasPermissions } from "../../shared/permissions.js";
import { fail } from "../http/errors.mjs";
import {
  accessOf,
  applyRoleChange,
  parseRoleCodes,
  roleCodesOf,
  roleFields,
  rolesOf,
} from "./roles.mjs";

const derive = promisify(scrypt);
const SESSION_MS = 12 * 60 * 60 * 1000;
const ACTIVITY_THROTTLE_MS = 5 * 60 * 1000;
const RESET_REQUEST_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const MAX_USERS = 200;
const MAX_SELF_REGISTERED_USERS = 150;
const USER_ACTIONS = {
  create: "USER_CREATE",
  update: "USER_UPDATE",
  unlock: "USER_UPDATE",
  password: "USER_PASSWORD",
  recovery: "USER_PASSWORD",
  "dismiss-reset": "USER_PASSWORD",
};
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const authenticatedVersion = Symbol("authenticatedVersion");
const digest = (value) => createHash("sha256").update(value).digest("hex");
/** Why a Google sign-in is turned down, in a word the login page can explain. */
const refusal = (reason) => Object.assign(fail(reason, 409), { reason });
const publicUser = (user, installation) => {
  const access = accessOf(installation, roleCodesOf(user));
  return {
    id: user.id,
    username: user.username,
    role: roleFields(roleCodesOf(user)).role,
    ...(user.google ? { googleEmail: user.google.email } : {}),
    ...(user.passwordHash ? {} : { passwordless: true }),
    ...access,
  };
};
const authenticatedUser = (user, installation) =>
  Object.defineProperty(publicUser(user, installation), authenticatedVersion, {
    value: user.sessionVersion || 0,
  });
const lockEnd = (entry) => new Date(entry?.lockedUntil || 0).getTime();
const forbidden = () =>
  fail("Tài khoản của bạn chưa được cấp quyền thực hiện thao tác này.", 403);
const usernameOf = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";
const normalizeRecoveryCode = (value) =>
  typeof value === "string"
    ? value
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
    : "";

/** A free username made from the part of an email address before the @. */
function usernameFrom(email, users) {
  const wanted = usernameOf(email.split("@")[0])
    .replace(/[^a-z0-9_.-]/g, "")
    .slice(0, 36);
  const stem = wanted.length >= 3 ? wanted : "hocvien";
  let username = stem;
  for (let i = 2; users.some((u) => u.username === username); i++)
    username = `${stem}${i}`;
  return username;
}

function generateRecoveryCodeText() {
  const bytes = randomBytes(12);
  let chars = "";
  for (let i = 0; i < 12; i++) {
    chars += RECOVERY_ALPHABET[bytes[i] % RECOVERY_ALPHABET.length];
  }
  return `RUSSO-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

async function hashPassword(password, salt) {
  return Buffer.from(await derive(password, salt, 64)).toString("hex");
}

function validatePassword(password) {
  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  ) {
    throw fail("Mật khẩu cần 8–128 ký tự.", 400);
  }
}

async function createPasswordFields(password) {
  validatePassword(password);
  const salt = randomBytes(16).toString("hex");
  return {
    salt,
    passwordHash: await hashPassword(password, salt),
  };
}

async function matches(secret, salt, expectedHash) {
  // Hash even when there is nothing to compare with, so that the response time
  // does not tell whether the account exists.
  const actual = await hashPassword(secret, salt || "0".repeat(32));
  return (
    !!expectedHash &&
    timingSafeEqual(
      Buffer.from(actual, "hex"),
      Buffer.from(expectedHash, "hex"),
    )
  );
}

/** Installs a new password: signs out old sessions and lifts any lockout. */
function applyPassword(user, passwordFields) {
  Object.assign(user, passwordFields, { sessionVersion: randomUUID() });
  clearLockout(user);
}

function clearLockout(user) {
  delete user.failedLogins;
  delete user.lockedUntil;
}

function clearRecovery(user) {
  delete user.recoverySalt;
  delete user.recoveryHash;
  delete user.recoveryCreatedAt;
}

// The initial two accounts are installed atomically. Subsequent account edits
// use a revision check so concurrent admins cannot overwrite one another.
export function createAccountStore(
  db,
  now = Date.now,
  { lockout = process.env.NODE_ENV !== "development" } = {},
) {
  const accounts = db.collection("accounts");
  const sessions = db.collection("account_sessions");
  const resetRequests = db.collection("password_reset_requests");

  async function clearPendingReset(userId) {
    await resetRequests.deleteMany({ userId }).catch(() => {});
  }

  const INSTALLATION_TTL_MS = 5000;
  const SESSION_CACHE_TTL_MS = 30000;
  let installationCache = null;
  const sessionCache = new Map();

  function invalidateCaches({ clearSessions = true } = {}) {
    installationCache = null;
    if (clearSessions) sessionCache.clear();
  }

  async function readInstallation({ fresh = false } = {}) {
    if (
      !fresh &&
      installationCache &&
      now() - installationCache.at < INSTALLATION_TTL_MS
    ) {
      return installationCache.doc;
    }
    const doc = await accounts.findOne({ _id: "installation" });
    installationCache = { doc, at: now() };
    return doc;
  }

  // Failed logins for names that cannot log in, and per-(username, clientKey)
  // lockouts so one client IP cannot lock out the real account owner elsewhere.
  const unknownLogins = new Map();
  const clientLogins = new Map();

  function clearClientLockoutsFor(username) {
    const prefix = `${username}:`;
    for (const key of clientLogins.keys()) {
      if (key.startsWith(prefix)) clientLogins.delete(key);
    }
  }

  async function touchLastActive(userId) {
    const at = new Date(now());
    await accounts
      .updateOne(
        { _id: "installation" },
        { $set: { "users.$[u].lastActiveAt": at } },
        { arrayFilters: [{ "u.id": userId }] },
      )
      .catch(() => {});
    if (installationCache?.doc?.users) {
      const cached = installationCache.doc.users.find((u) => u.id === userId);
      if (cached) cached.lastActiveAt = at;
    }
  }

  /**
   * Runs `change` on a copy of the installation and saves it, starting over
   * when someone else saved in between. Throwing from `change` saves nothing.
   */
  async function mutate(change, { clearSessions = true } = {}) {
    for (let retry = 0; retry < 5; retry++) {
      const installation = await readInstallation({ fresh: true });
      if (!installation) throw fail("Chưa thiết lập tài khoản.", 409);
      const draft = {
        users: installation.users.map((u) => ({ ...u })),
        roles: installation.roles,
      };
      const value = await change(draft);
      const result = await accounts.updateOne(
        {
          _id: "installation",
          revision: installation.revision ?? { $exists: false },
        },
        {
          $set: {
            users: draft.users,
            ...(draft.roles ? { roles: draft.roles } : {}),
            revision: (installation.revision || 0) + 1,
          },
        },
      );
      if (result.matchedCount) {
        invalidateCaches({ clearSessions });
        return value;
      }
    }
    throw fail("Tài khoản vừa được cập nhật ở nơi khác. Hãy thử lại.", 409);
  }

  /** The account behind a live session, or null. */
  async function findSession(
    key,
    { fresh = false, preloadedInstallation } = {},
  ) {
    let session = null;
    const cached = !fresh ? sessionCache.get(key) : null;
    if (cached && now() - cached.at < SESSION_CACHE_TTL_MS) {
      session = cached.value;
    } else {
      session = await sessions.findOne({ _id: key });
      if (sessionCache.size >= 2000) {
        sessionCache.delete(sessionCache.keys().next().value);
      }
      sessionCache.set(key, { value: session, at: now() });
    }
    if (!session || session.expiresAt.getTime() <= now()) {
      sessionCache.delete(key);
      return null;
    }
    const installation =
      preloadedInstallation ?? (await readInstallation({ fresh }));
    const user = installation?.users.find((u) => u.id === session.userId);
    if (
      !user ||
      user.disabled ||
      (user.sessionVersion || 0) !== (session.version || 0)
    )
      return null;
    return { user, installation };
  }

  /** The acting user as currently stored; the request may hold an old copy. */
  function currentActor(installation, actor, permission) {
    const stored = installation.users.find((u) => u.id === actor?.id);
    const current =
      stored && !stored.disabled ? publicUser(stored, installation) : null;
    if (!hasPermissions(current, [permission])) throw forbidden();
    return current;
  }

  function assertNotLocked(entry) {
    if (!lockout) return;
    const left = lockEnd(entry) - now();
    if (left > 0)
      throw fail(
        `Tài khoản tạm khóa do nhập sai nhiều lần. Hãy thử lại sau ${Math.ceil(left / 60000)} phút.`,
        423,
      );
  }

  function countFailure(entry) {
    entry.failedLogins = (entry.failedLogins || 0) + 1;
    if (entry.failedLogins < MAX_FAILED_LOGINS) return;
    entry.failedLogins = 0;
    entry.lockedUntil = new Date(now() + LOCKOUT_MS);
  }

  /** Counts a wrong password and always throws the answer for the client. */
  async function rejectLogin(username, userId, clientKey) {
    if (!lockout) throw fail("Tên đăng nhập hoặc mật khẩu không đúng.", 401);
    let entry;
    if (clientKey) {
      const key = `${username}:${clientKey}`;
      entry = clientLogins.get(key) || {};
      if (lockEnd(entry) <= now()) countFailure(entry);
      clientLogins.delete(key);
      clientLogins.set(key, entry);
      if (clientLogins.size > 5000)
        clientLogins.delete(clientLogins.keys().next().value);
    } else if (userId) {
      entry = await mutate(({ users }) => {
        const user = users.find((u) => u.id === userId);
        if (user && lockEnd(user) <= now()) countFailure(user);
        return user;
      });
    } else {
      entry = unknownLogins.get(username) || {};
      if (lockEnd(entry) <= now()) countFailure(entry);
      unknownLogins.delete(username);
      unknownLogins.set(username, entry);
      if (unknownLogins.size > 1000)
        unknownLogins.delete(unknownLogins.keys().next().value);
    }
    assertNotLocked(entry);
    throw fail("Tên đăng nhập hoặc mật khẩu không đúng.", 401);
  }

  return {
    async initialize() {
      await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      await resetRequests.createIndex(
        { expiresAt: 1 },
        { expireAfterSeconds: 0 },
      );
    },
    async configured() {
      return !!(await readInstallation());
    },
    async setup(body) {
      const users = [];
      for (const role of ["teacher", "student"]) {
        const username = usernameOf(body?.[role]?.username);
        const password = body?.[role]?.password;
        if (
          !/^[a-z0-9_.-]{3,40}$/.test(username) ||
          typeof password !== "string" ||
          password.length < 8 ||
          password.length > 128
        )
          throw fail(
            "Tên đăng nhập gồm 3–40 ký tự a–z, số, _, . hoặc -. Mật khẩu cần 8–128 ký tự.",
            400,
          );
        const salt = randomBytes(16).toString("hex");
        users.push({
          id: randomUUID(),
          username,
          ...roleFields([role === "teacher" ? "admin" : role]),
          createdAt: new Date(now()),
          salt,
          passwordHash: await hashPassword(password, salt),
        });
      }
      if (users[0].username === users[1].username)
        throw fail("Hai tài khoản cần tên đăng nhập khác nhau.", 400);
      try {
        await accounts.insertOne({
          _id: "installation",
          users,
          revision: 1,
          createdAt: new Date(now()),
        });
        invalidateCaches();
      } catch (error) {
        if (error.code === 11000)
          throw fail("Tài khoản đã được thiết lập. Hãy đăng nhập.", 409);
        throw error;
      }
      return authenticatedUser(users[0], { users });
    },
    async ensureDevAdmin(rawUsername, rawPassword) {
      const username = usernameOf(rawUsername);
      if (!/^[a-z0-9_.-]{3,40}$/.test(username)) return { created: false };
      if (
        typeof rawPassword !== "string" ||
        rawPassword.length < 8 ||
        rawPassword.length > 128
      )
        return { created: false };
      const existing = await readInstallation({ fresh: true });
      if (!existing || existing.users.some((u) => u.username === username)) {
        return { created: false };
      }
      const passwordFields = await createPasswordFields(rawPassword);
      return mutate((installation) => {
        if (installation.users.some((u) => u.username === username))
          return { created: false };
        installation.users.push({
          id: randomUUID(),
          username,
          ...roleFields(["admin"]),
          ...passwordFields,
          createdAt: new Date(now()),
        });
        return { created: true, username };
      });
    },
    async login(body, { clientKey } = {}) {
      const username = usernameOf(body?.username);
      const password = body?.password;
      if (!username || typeof password !== "string" || password.length > 128)
        throw fail("Tên đăng nhập hoặc mật khẩu không đúng.", 401);
      const installation = await readInstallation({ fresh: true });
      const user = installation?.users.find((u) => u.username === username);
      const usable = user && !user.disabled;
      const valid = await matches(password, user?.salt, user?.passwordHash);
      if (clientKey) {
        assertNotLocked(clientLogins.get(`${username}:${clientKey}`));
      }
      assertNotLocked(usable ? user : unknownLogins.get(username));
      if (!usable || !valid)
        await rejectLogin(username, usable ? user.id : undefined, clientKey);
      if (clientKey) clientLogins.delete(`${username}:${clientKey}`);
      if (user.failedLogins || user.lockedUntil)
        await mutate(({ users }) => {
          const current = users.find((u) => u.id === user.id);
          if (current) {
            clearLockout(current);
            current.lastActiveAt = new Date(now());
          }
        });
      else if (
        !user.lastActiveAt ||
        now() - new Date(user.lastActiveAt).getTime() >= ACTIVITY_THROTTLE_MS
      ) {
        await touchLastActive(user.id);
      }
      return authenticatedUser(user, installation);
    },
    /** Signs in with a Google account. A new one becomes a student. */
    async loginWithGoogle({ id, email }) {
      const owns = (u) => u.google?.id === id;
      const installation = await readInstallation({ fresh: true });
      const known = installation?.users.find(owns);
      if (known?.disabled) throw refusal("disabled");
      if (known)
        return { user: authenticatedUser(known, installation), created: false };
      return mutate((draft) => {
        // Another tab may have been faster.
        let user = draft.users.find(owns);
        const created = !user;
        if (created) {
          if (draft.users.length >= MAX_USERS) throw refusal("full");
          const selfRegisteredCount = draft.users.filter(
            (u) => !u.passwordHash && u.google?.id,
          ).length;
          if (selfRegisteredCount >= MAX_SELF_REGISTERED_USERS)
            throw refusal("full");
          user = {
            id: randomUUID(),
            username: usernameFrom(email, draft.users),
            ...roleFields(["student"]),
            google: { id, email },
            createdAt: new Date(now()),
          };
          draft.users.push(user);
        }
        return { user: authenticatedUser(user, draft), created };
      });
    },
    /** Lets the owner of a session (see `sessionKey`) sign in with Google. */
    async linkGoogle(key, { id, email }) {
      const session = await findSession(key, { fresh: true });
      if (!session) throw refusal("expired");
      await mutate(({ users }) => {
        const user = users.find((u) => u.id === session.user.id);
        if (users.some((u) => u !== user && u.google?.id === id))
          throw refusal("taken");
        user.google = { id, email };
      });
      return { id: session.user.id };
    },
    async unlinkGoogle(userId) {
      return mutate(({ users }) => {
        const user = users.find((u) => u.id === userId);
        if (!user.passwordHash)
          throw fail(
            "Hãy đặt mật khẩu trước khi bỏ liên kết, nếu không bạn sẽ không đăng nhập lại được.",
            409,
          );
        delete user.google;
        return { unlinked: true };
      });
    },
    async createSession(user) {
      const installation = await readInstallation({ fresh: true });
      const current = installation?.users.find((u) => u.id === user.id);
      if (!current || current.disabled)
        throw fail("Tài khoản không khả dụng.", 401);
      if (user[authenticatedVersion] !== (current.sessionVersion || 0))
        throw fail("Thông tin tài khoản vừa thay đổi. Hãy đăng nhập lại.", 401);
      const token = randomBytes(32).toString("base64url");
      const key = digest(token);
      const expiresAt = new Date(now() + SESSION_MS);
      const doc = {
        _id: key,
        userId: user.id,
        version: current.sessionVersion || 0,
        expiresAt,
      };
      await sessions.insertOne(doc);
      sessionCache.set(key, { value: doc, at: now() });
      return token;
    },
    async statusAndUser(token, { fresh = false } = {}) {
      const installation = await readInstallation({ fresh });
      if (!installation) return { configured: false, user: null };
      if (typeof token !== "string" || !/^[a-zA-Z0-9_-]{43}$/.test(token))
        return { configured: true, user: null };
      const session = await findSession(digest(token), {
        fresh,
        preloadedInstallation: installation,
      });
      if (!session) return { configured: true, user: null };
      const { user } = session;
      if (
        !user.lastActiveAt ||
        now() - new Date(user.lastActiveAt).getTime() >= ACTIVITY_THROTTLE_MS
      ) {
        void touchLastActive(user.id);
      }
      return { configured: true, user: publicUser(user, installation) };
    },
    async getUser(token) {
      if (typeof token !== "string" || !/^[a-zA-Z0-9_-]{43}$/.test(token))
        return null;
      const session = await findSession(digest(token));
      if (!session) return null;
      const { user, installation } = session;
      if (
        !user.lastActiveAt ||
        now() - new Date(user.lastActiveAt).getTime() >= ACTIVITY_THROTTLE_MS
      ) {
        void touchLastActive(user.id);
      }
      return publicUser(user, installation);
    },
    async listUsers() {
      const installation = await readInstallation({ fresh: true });
      return (installation?.users || []).map((u) => ({
        ...publicUser(u, installation),
        disabled: !!u.disabled,
        lockedUntil:
          lockout && lockEnd(u) > now() ? new Date(lockEnd(u)) : null,
        hasRecoveryCode: !!u.recoveryHash,
        lastActiveAt: u.lastActiveAt || null,
        createdAt: u.createdAt || installation.createdAt,
      }));
    },
    async listRoles() {
      const installation = await readInstallation({ fresh: true });
      const users = installation?.users || [];
      return rolesOf(installation).map((role) => ({
        ...role,
        userCount: users.filter((u) => roleCodesOf(u).includes(role.code))
          .length,
      }));
    },
    async listResetRequests() {
      const rows = await resetRequests
        .find({ expiresAt: { $gte: new Date(now()) } })
        .sort({ requestedAt: -1 })
        .limit(50)
        .toArray();
      return rows.map((row) => ({
        id: row._id,
        userId: row.userId,
        username: row.username,
        note: row.note || "",
        requestedAt: row.requestedAt,
      }));
    },
    async requestPasswordReset(body) {
      const username = usernameOf(body?.username);
      if (!/^[a-z0-9_.-]{3,40}$/.test(username)) {
        throw fail("Tên đăng nhập gồm 3–40 ký tự a–z, số, _, . hoặc -.", 400);
      }
      const note =
        typeof body?.note === "string" ? body.note.trim().slice(0, 160) : "";
      const installation = await readInstallation();
      const user = installation?.users.find((u) => u.username === username);
      if (user && !user.disabled) {
        const timestamp = new Date(now());
        await resetRequests.updateOne(
          { _id: user.id },
          {
            $set: {
              userId: user.id,
              username: user.username,
              note,
              requestedAt: timestamp,
              expiresAt: new Date(now() + RESET_REQUEST_MS),
            },
          },
          { upsert: true },
        );
      }
      return { requested: true };
    },
    /** `authorize(installation, target)` may veto by throwing. */
    async generateRecoveryCode(userId, authorize) {
      const recoveryCode = generateRecoveryCodeText();
      const recoverySalt = randomBytes(16).toString("hex");
      const recoveryHash = await hashPassword(
        normalizeRecoveryCode(recoveryCode),
        recoverySalt,
      );
      const username = await mutate((installation) => {
        const target = installation.users.find((u) => u.id === userId);
        authorize?.(installation, target);
        if (!target || target.disabled)
          throw fail("Tài khoản không khả dụng.", 404);
        Object.assign(target, {
          recoverySalt,
          recoveryHash,
          recoveryCreatedAt: new Date(now()),
        });
        return target.username;
      });
      await clearPendingReset(userId);
      return { recoveryCode, username };
    },
    async resetPasswordWithCode(body) {
      const username = usernameOf(body?.username);
      const code = normalizeRecoveryCode(body?.recoveryCode);
      if (!username || !code || code.length > 64)
        throw fail("Tên đăng nhập hoặc mã khôi phục không đúng.", 401);
      const passwordFields = await createPasswordFields(body?.password);
      const target = await mutate(async ({ users }) => {
        const user = users.find((u) => u.username === username);
        const valid = await matches(
          code,
          user?.recoverySalt,
          user?.recoveryHash,
        );
        if (!valid || user.disabled)
          throw fail("Tên đăng nhập hoặc mã khôi phục không đúng.", 401);
        applyPassword(user, passwordFields);
        clearRecovery(user);
        return user;
      });
      await clearPendingReset(target.id);
      return { reset: true, username: target.username };
    },
    async resetPasswordWithMaster(body) {
      const username = usernameOf(body?.username);
      if (!/^[a-z0-9_.-]{3,40}$/.test(username))
        throw fail("Tên đăng nhập gồm 3–40 ký tự a–z, số, _, . hoặc -.", 400);
      const passwordFields = await createPasswordFields(body?.password);
      const target = await mutate(({ users }) => {
        const user = users.find((u) => u.username === username);
        if (!user || user.disabled)
          throw fail("Không thể đặt lại mật khẩu cho tài khoản này.", 400);
        applyPassword(user, passwordFields);
        clearRecovery(user);
        return user;
      });
      await clearPendingReset(target.id);
      return { reset: true, username: target.username };
    },
    async changePassword(userId, body) {
      const currentPassword = body?.currentPassword ?? "";
      if (typeof currentPassword !== "string" || currentPassword.length > 128)
        throw fail("Mật khẩu hiện tại không đúng.", 401);
      const passwordFields = await createPasswordFields(body?.newPassword);
      const user = await mutate(async (installation) => {
        const target = installation.users.find((u) => u.id === userId);
        // Accounts that came from Google have no password to confirm yet.
        const valid =
          (target && !target.passwordHash) ||
          (await matches(currentPassword, target?.salt, target?.passwordHash));
        if (!valid || target.disabled)
          throw fail("Mật khẩu hiện tại không đúng.", 401);
        applyPassword(target, passwordFields);
        return authenticatedUser(target, installation);
      });
      await clearPendingReset(userId);
      return { changed: true, user };
    },
    async manageUser(body, actor) {
      const action = body?.action;
      if (typeof action !== "string" || !Object.hasOwn(USER_ACTIONS, action))
        throw fail("Thao tác tài khoản không hợp lệ.", 400);
      if (!hasPermissions(actor, [USER_ACTIONS[action]])) throw forbidden();
      // Checked against the stored actor on every try. Someone who may edit
      // accounts must not reach accounts or roles stronger than their own.
      const authorize = (installation, target, codes = []) => {
        const current = currentActor(installation, actor, USER_ACTIONS[action]);
        const affected = [...(target ? roleCodesOf(target) : []), ...codes];
        const access = accessOf(installation, affected, {
          includeInactive: true,
        });
        // Admins may assign existing valid roles when managing users, while
        // non-admin user managers cannot touch accounts/roles stronger than theirs.
        if (
          target?.id !== actor.id &&
          !current.isAdmin &&
          !covers(current, access)
        )
          throw fail(
            "Bạn không thể thao tác trên tài khoản hoặc vai trò có quyền cao hơn mình.",
            403,
          );
      };
      if (action === "dismiss-reset") {
        if (typeof body.id !== "string" || !body.id)
          throw fail("Không tìm thấy tài khoản.", 404);
        const installation = await readInstallation();
        const target = installation?.users.find((u) => u.id === body.id);
        if (target) authorize(installation, target);
        await clearPendingReset(body.id);
        return { dismissed: true, username: target?.username };
      }
      if (action === "recovery")
        return this.generateRecoveryCode(body.id, authorize);
      const passwordFields =
        action === "create" || action === "password"
          ? await createPasswordFields(body.password)
          : null;
      const username = usernameOf(body.username);
      if (action === "create" && !/^[a-z0-9_.-]{3,40}$/.test(username))
        throw fail(
          "Tên đăng nhập không hợp lệ (3–40 ký tự a–z, số, _, . hoặc -).",
          400,
        );
      if (action === "update" && typeof body.disabled !== "boolean")
        throw fail("Trạng thái tài khoản không hợp lệ.", 400);
      const user = await mutate((installation) => {
        const { users } = installation;
        const codes = ["create", "update"].includes(action)
          ? parseRoleCodes(body, installation)
          : undefined;
        let changed;
        if (action === "create") {
          authorize(installation, null, codes);
          if (users.length >= MAX_USERS)
            throw fail(
              `Ứng dụng hiện hỗ trợ tối đa ${MAX_USERS} tài khoản.`,
              409,
            );
          if (users.some((u) => u.username === username))
            throw fail("Tên đăng nhập đã tồn tại.", 409);
          changed = {
            id: randomUUID(),
            username,
            ...roleFields(codes),
            ...passwordFields,
            createdAt: new Date(now()),
          };
          users.push(changed);
        } else {
          changed = users.find((u) => u.id === body.id);
          authorize(installation, changed, codes);
          if (!changed) throw fail("Không tìm thấy tài khoản.", 404);
          if (action === "unlock") {
            clearLockout(changed);
            clearClientLockoutsFor(changed.username);
          } else if (action === "password") {
            applyPassword(changed, passwordFields);
            clearClientLockoutsFor(changed.username);
          } else {
            const own = roleCodesOf(changed);
            if (
              changed.id === actor.id &&
              (body.disabled ||
                own.length !== codes.length ||
                !own.every((code) => codes.includes(code)))
            )
              throw fail(
                "Bạn không thể tự khóa hoặc đổi vai trò của chính mình.",
                409,
              );
            Object.assign(changed, roleFields(codes), {
              disabled: body.disabled,
              sessionVersion: randomUUID(),
            });
          }
        }
        if (!users.some((u) => roleCodesOf(u).includes("admin") && !u.disabled))
          throw fail("Cần giữ ít nhất một quản trị viên đang hoạt động.", 409);
        return {
          ...publicUser(changed, installation),
          disabled: !!changed.disabled,
        };
      });
      if (action === "password") await clearPendingReset(user.id);
      return { user };
    },
    async manageRole(body, actor) {
      if (!["create", "update", "delete"].includes(body?.action))
        throw fail("Thao tác vai trò không hợp lệ.", 400);
      return mutate((installation) => {
        const current = currentActor(installation, actor, "ROLE_MANAGE");
        return applyRoleChange(installation, body, (permissions) => {
          if (!covers(current, { isAdmin: false, permissions }))
            throw fail(
              "Bạn chỉ được cấp những quyền mà chính bạn đang có.",
              403,
            );
        });
      });
    },
    async logout(token) {
      if (token) {
        const key = digest(token);
        sessionCache.delete(key);
        await sessions.deleteOne({ _id: key });
      }
    },
  };
}

export function accountCookie(
  token,
  request,
  expire = false,
  env = process.env,
) {
  const isHttps =
    new URL(request.url).protocol === "https:" ||
    (env.RENDER_EXTERNAL_URL || env.PUBLIC_ORIGIN || "").startsWith("https://");
  return `russo.account=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${expire ? 0 : SESSION_MS / 1000}${isHttps ? "; Secure" : ""}`;
}

export function cookieValue(request, name) {
  return request.headers
    .get("cookie")
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

export const accountToken = (request) => cookieValue(request, "russo.account");

/** Names a session without being able to open it. */
export const sessionKey = (token) => digest(token);
