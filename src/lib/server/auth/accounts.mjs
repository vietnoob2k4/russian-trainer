import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
const SESSION_MS = 12 * 60 * 60 * 1000;
const RESET_REQUEST_MS = 7 * 24 * 60 * 60 * 1000;
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const authenticatedVersion = Symbol("authenticatedVersion");
const digest = (value) => createHash("sha256").update(value).digest("hex");
const fail = (message, status) => Object.assign(new Error(message), { status });
const adminOf = (user) => user.admin ?? user.role === "teacher";
const publicUser = (user) => ({
  id: user.id,
  username: user.username,
  role: user.role,
  isAdmin: adminOf(user),
});
const authenticatedUser = (user) =>
  Object.defineProperty(publicUser(user), authenticatedVersion, {
    value: user.sessionVersion || 0,
  });
const usernameOf = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";
const normalizeRecoveryCode = (value) =>
  typeof value === "string"
    ? value
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "")
    : "";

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

// The initial two accounts are installed atomically. Subsequent account edits
// use a revision check so concurrent admins cannot overwrite one another.
export function createAccountStore(db, now = Date.now) {
  const accounts = db.collection("accounts");
  const sessions = db.collection("account_sessions");
  const resetRequests = db.collection("password_reset_requests");

  async function clearPendingReset(userId) {
    await resetRequests.deleteMany({ userId }).catch(() => {});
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
      return !!(await accounts.findOne({ _id: "installation" }));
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
          role,
          admin: role === "teacher",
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
      } catch (error) {
        if (error.code === 11000)
          throw fail("Tài khoản đã được thiết lập. Hãy đăng nhập.", 409);
        throw error;
      }
      return authenticatedUser(users[0]);
    },
    async login(body) {
      const username = usernameOf(body?.username);
      const password = body?.password;
      if (!username || typeof password !== "string" || password.length > 128)
        throw fail("Tên đăng nhập hoặc mật khẩu không đúng.", 401);
      const installation = await accounts.findOne({ _id: "installation" });
      const user = installation?.users.find((u) => u.username === username);
      const actual = await hashPassword(password, user?.salt || "0".repeat(32));
      if (
        !user ||
        user.disabled ||
        !timingSafeEqual(
          Buffer.from(actual, "hex"),
          Buffer.from(user.passwordHash, "hex"),
        )
      )
        throw fail("Tên đăng nhập hoặc mật khẩu không đúng.", 401);
      return authenticatedUser(user);
    },
    async createSession(user) {
      const installation = await accounts.findOne({ _id: "installation" });
      const current = installation?.users.find((u) => u.id === user.id);
      if (!current || current.disabled)
        throw fail("Tài khoản không khả dụng.", 401);
      if (user[authenticatedVersion] !== (current.sessionVersion || 0))
        throw fail("Thông tin tài khoản vừa thay đổi. Hãy đăng nhập lại.", 401);
      const token = randomBytes(32).toString("base64url");
      await sessions.insertOne({
        _id: digest(token),
        userId: user.id,
        version: current.sessionVersion || 0,
        expiresAt: new Date(now() + SESSION_MS),
      });
      return token;
    },
    async getUser(token) {
      if (typeof token !== "string" || !/^[a-zA-Z0-9_-]{43}$/.test(token))
        return null;
      const session = await sessions.findOne({ _id: digest(token) });
      if (!session || session.expiresAt.getTime() <= now()) return null;
      const installation = await accounts.findOne({ _id: "installation" });
      const user = installation?.users.find((u) => u.id === session.userId);
      return user &&
        !user.disabled &&
        (user.sessionVersion || 0) === (session.version || 0)
        ? publicUser(user)
        : null;
    },
    async listUsers() {
      const installation = await accounts.findOne({ _id: "installation" });
      return (installation?.users || []).map((u) => ({
        ...publicUser(u),
        disabled: !!u.disabled,
        hasRecoveryCode: !!u.recoveryHash,
        createdAt: u.createdAt || installation.createdAt,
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
      const installation = await accounts.findOne({ _id: "installation" });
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
    async generateRecoveryCode(userId) {
      for (let retry = 0; retry < 5; retry++) {
        const installation = await accounts.findOne({ _id: "installation" });
        if (!installation) throw fail("Chưa thiết lập tài khoản.", 409);
        const users = installation.users.map((u) => ({ ...u }));
        const target = users.find((u) => u.id === userId);
        if (!target || target.disabled)
          throw fail("Tài khoản không khả dụng.", 404);
        const recoveryCode = generateRecoveryCodeText();
        const recoverySalt = randomBytes(16).toString("hex");
        const recoveryHash = await hashPassword(
          normalizeRecoveryCode(recoveryCode),
          recoverySalt,
        );
        target.recoverySalt = recoverySalt;
        target.recoveryHash = recoveryHash;
        target.recoveryCreatedAt = new Date(now());
        const result = await accounts.updateOne(
          {
            _id: "installation",
            revision: installation.revision ?? { $exists: false },
          },
          { $set: { users, revision: (installation.revision || 0) + 1 } },
        );
        if (result.matchedCount) {
          await clearPendingReset(target.id);
          return { recoveryCode, username: target.username };
        }
      }
      throw fail("Tài khoản vừa được cập nhật ở nơi khác. Hãy thử lại.", 409);
    },
    async resetPasswordWithCode(body) {
      const username = usernameOf(body?.username);
      const code = normalizeRecoveryCode(body?.recoveryCode);
      const password = body?.password;
      if (!username || !code || code.length > 64)
        throw fail("Tên đăng nhập hoặc mã khôi phục không đúng.", 401);
      const passwordFields = await createPasswordFields(password);
      for (let retry = 0; retry < 5; retry++) {
        const installation = await accounts.findOne({ _id: "installation" });
        if (!installation) throw fail("Chưa thiết lập tài khoản.", 409);
        const users = installation.users.map((u) => ({ ...u }));
        const target = users.find((u) => u.username === username);
        const actual = await hashPassword(
          code,
          target?.recoverySalt || "0".repeat(32),
        );
        if (
          !target ||
          target.disabled ||
          !target.recoveryHash ||
          !timingSafeEqual(
            Buffer.from(actual, "hex"),
            Buffer.from(target.recoveryHash, "hex"),
          )
        )
          throw fail("Tên đăng nhập hoặc mã khôi phục không đúng.", 401);
        Object.assign(target, passwordFields, { sessionVersion: randomUUID() });
        delete target.recoverySalt;
        delete target.recoveryHash;
        delete target.recoveryCreatedAt;
        const result = await accounts.updateOne(
          {
            _id: "installation",
            revision: installation.revision ?? { $exists: false },
          },
          { $set: { users, revision: (installation.revision || 0) + 1 } },
        );
        if (result.matchedCount) {
          await clearPendingReset(target.id);
          return { reset: true, username: target.username };
        }
      }
      throw fail("Tài khoản vừa được cập nhật ở nơi khác. Hãy thử lại.", 409);
    },
    async resetPasswordWithMaster(body) {
      const username = usernameOf(body?.username);
      if (!/^[a-z0-9_.-]{3,40}$/.test(username))
        throw fail("Tên đăng nhập gồm 3–40 ký tự a–z, số, _, . hoặc -.", 400);
      const passwordFields = await createPasswordFields(body?.password);
      for (let retry = 0; retry < 5; retry++) {
        const installation = await accounts.findOne({ _id: "installation" });
        if (!installation) throw fail("Chưa thiết lập tài khoản.", 409);
        const users = installation.users.map((u) => ({ ...u }));
        const target = users.find((u) => u.username === username);
        if (!target || target.disabled)
          throw fail("Không thể đặt lại mật khẩu cho tài khoản này.", 400);
        Object.assign(target, passwordFields, { sessionVersion: randomUUID() });
        delete target.recoverySalt;
        delete target.recoveryHash;
        delete target.recoveryCreatedAt;
        const result = await accounts.updateOne(
          {
            _id: "installation",
            revision: installation.revision ?? { $exists: false },
          },
          { $set: { users, revision: (installation.revision || 0) + 1 } },
        );
        if (result.matchedCount) {
          await clearPendingReset(target.id);
          return { reset: true, username: target.username };
        }
      }
      throw fail("Tài khoản vừa được cập nhật ở nơi khác. Hãy thử lại.", 409);
    },
    async changePassword(userId, body) {
      const currentPassword = body?.currentPassword;
      if (typeof currentPassword !== "string" || currentPassword.length > 128)
        throw fail("Mật khẩu hiện tại không đúng.", 401);
      const passwordFields = await createPasswordFields(body?.newPassword);
      for (let retry = 0; retry < 5; retry++) {
        const installation = await accounts.findOne({ _id: "installation" });
        if (!installation) throw fail("Chưa thiết lập tài khoản.", 409);
        const users = installation.users.map((u) => ({ ...u }));
        const target = users.find((u) => u.id === userId);
        const actual = await hashPassword(
          currentPassword,
          target?.salt || "0".repeat(32),
        );
        if (
          !target ||
          target.disabled ||
          !timingSafeEqual(
            Buffer.from(actual, "hex"),
            Buffer.from(target.passwordHash, "hex"),
          )
        )
          throw fail("Mật khẩu hiện tại không đúng.", 401);
        Object.assign(target, passwordFields, { sessionVersion: randomUUID() });
        const result = await accounts.updateOne(
          {
            _id: "installation",
            revision: installation.revision ?? { $exists: false },
          },
          { $set: { users, revision: (installation.revision || 0) + 1 } },
        );
        if (result.matchedCount) {
          await clearPendingReset(target.id);
          return { changed: true, user: authenticatedUser(target) };
        }
      }
      throw fail("Tài khoản vừa được cập nhật ở nơi khác. Hãy thử lại.", 409);
    },
    async manageUser(body, actor) {
      if (!actor?.isAdmin) throw fail("Bạn không có quyền quản trị.", 403);
      const action = body?.action;
      if (
        !["create", "update", "password", "recovery", "dismiss-reset"].includes(
          action,
        )
      )
        throw fail("Thao tác tài khoản không hợp lệ.", 400);
      if (action === "dismiss-reset") {
        if (typeof body.id !== "string" || !body.id)
          throw fail("Không tìm thấy tài khoản.", 404);
        await clearPendingReset(body.id);
        return { dismissed: true };
      }
      if (action === "recovery") {
        const installation = await accounts.findOne({ _id: "installation" });
        if (!installation) throw fail("Chưa thiết lập tài khoản.", 409);
        const currentActor = installation.users.find((u) => u.id === actor.id);
        if (!currentActor || currentActor.disabled || !adminOf(currentActor))
          throw fail("Bạn không có quyền quản trị.", 403);
        return this.generateRecoveryCode(body.id);
      }
      let passwordFields;
      if (action === "create" || action === "password") {
        passwordFields = await createPasswordFields(body.password);
      }
      if (
        action === "create" &&
        !/^[a-z0-9_.-]{3,40}$/.test(usernameOf(body.username))
      )
        throw fail(
          "Tên đăng nhập không hợp lệ (3–40 ký tự a–z, số, _, . hoặc -).",
          400,
        );
      if (
        action !== "password" &&
        !["admin", "teacher", "student"].includes(body.role)
      )
        throw fail("Vai trò không hợp lệ.", 400);
      if (action === "update" && typeof body.disabled !== "boolean")
        throw fail("Trạng thái tài khoản không hợp lệ.", 400);
      for (let retry = 0; retry < 5; retry++) {
        const installation = await accounts.findOne({ _id: "installation" });
        if (!installation) throw fail("Chưa thiết lập tài khoản.", 409);
        const currentActor = installation.users.find((u) => u.id === actor.id);
        if (!currentActor || currentActor.disabled || !adminOf(currentActor))
          throw fail("Bạn không có quyền quản trị.", 403);
        const users = installation.users.map((u) => ({ ...u }));
        let changed;
        if (action === "create") {
          if (users.length >= 200)
            throw fail("Ứng dụng hiện hỗ trợ tối đa 200 tài khoản.", 409);
          if (users.some((u) => u.username === usernameOf(body.username)))
            throw fail("Tên đăng nhập đã tồn tại.", 409);
          changed = {
            id: randomUUID(),
            username: usernameOf(body.username),
            role: body.role === "student" ? "student" : "teacher",
            admin: body.role === "admin",
            ...passwordFields,
            createdAt: new Date(now()),
          };
          users.push(changed);
        } else {
          changed = users.find((u) => u.id === body.id);
          if (!changed) throw fail("Không tìm thấy tài khoản.", 404);
          if (action === "password") Object.assign(changed, passwordFields);
          else {
            if (
              changed.id === actor.id &&
              (body.disabled || body.role !== "admin")
            )
              throw fail(
                "Bạn không thể tự khóa hoặc bỏ quyền quản trị của mình.",
                409,
              );
            Object.assign(changed, {
              role: body.role === "student" ? "student" : "teacher",
              admin: body.role === "admin",
              disabled: body.disabled,
            });
          }
          changed.sessionVersion = randomUUID();
        }
        if (!users.some((u) => adminOf(u) && !u.disabled))
          throw fail("Cần giữ ít nhất một quản trị viên đang hoạt động.", 409);
        const result = await accounts.updateOne(
          {
            _id: "installation",
            revision: installation.revision ?? { $exists: false },
          },
          { $set: { users, revision: (installation.revision || 0) + 1 } },
        );
        if (result.matchedCount) {
          if (action === "password") await clearPendingReset(changed.id);
          return {
            user: { ...publicUser(changed), disabled: !!changed.disabled },
          };
        }
      }
      throw fail("Tài khoản vừa được cập nhật ở nơi khác. Hãy thử lại.", 409);
    },
    async logout(token) {
      if (token) await sessions.deleteOne({ _id: digest(token) });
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

export function accountToken(request) {
  return request.headers
    .get("cookie")
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("russo.account="))
    ?.slice("russo.account=".length);
}
