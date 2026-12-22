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

async function hashPassword(password, salt) {
  return Buffer.from(await derive(password, salt, 64)).toString("hex");
}

// The initial two accounts are installed atomically. Subsequent account edits
// use a revision check so concurrent admins cannot overwrite one another.
export function createAccountStore(db, now = Date.now) {
  const accounts = db.collection("accounts");
  const sessions = db.collection("account_sessions");
  return {
    async initialize() {
      await sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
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
        createdAt: u.createdAt || installation.createdAt,
      }));
    },
    async manageUser(body, actor) {
      if (!actor?.isAdmin) throw fail("Bạn không có quyền quản trị.", 403);
      const action = body?.action;
      if (!["create", "update", "password"].includes(action))
        throw fail("Thao tác tài khoản không hợp lệ.", 400);
      let passwordFields;
      if (action === "create" || action === "password") {
        if (
          typeof body.password !== "string" ||
          body.password.length < 8 ||
          body.password.length > 128
        )
          throw fail("Mật khẩu cần 8–128 ký tự.", 400);
        const salt = randomBytes(16).toString("hex");
        passwordFields = {
          salt,
          passwordHash: await hashPassword(body.password, salt),
        };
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
        if (result.matchedCount)
          return {
            user: { ...publicUser(changed), disabled: !!changed.disabled },
          };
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
