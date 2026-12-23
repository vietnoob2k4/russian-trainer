import { hasSameOrigin } from "./request-origin.mjs";
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { accountCookie, accountToken } from "../auth/accounts.mjs";
import { handleAdmin } from "../admin/admin.mjs";
import { connectDatabase, CLUSTER, DATABASE } from "../db/database.mjs";

const SESSION_MS = 4 * 60 * 60 * 1000;
const MAX_BODY = 1500000;
const json = (value, status = 200, headers = {}) =>
  new Response(JSON.stringify(value), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
const sessionId = (request) =>
  request.headers
    .get("cookie")
    ?.split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith("russo.session="))
    ?.slice("russo.session=".length);

export function createBackend({
  service,
  env = process.env,
  connect = connectDatabase,
  now = Date.now,
  databaseSettings = null,
  requireAccounts = false,
} = {}) {
  const managed = databaseSettings !== null;
  const configured =
    managed && !!databaseSettings.username && !!databaseSettings.password;
  let configuredConnection = null;
  let connecting = null;
  let retryAt = 0;
  let databaseError = databaseSettings?.configurationError || "";
  async function ensureConfiguredConnection(force = false) {
    if (!configured || configuredConnection) return configuredConnection;
    if (connecting) return connecting;
    if (!force && retryAt > now()) return null;
    connecting = (async () => {
      try {
        configuredConnection = await connect(
          databaseSettings.username,
          databaseSettings.password,
        );
        databaseError = "";
        return configuredConnection;
      } catch {
        databaseError =
          "Không kết nối được MongoDB. Kiểm tra cấu hình dự án và quyền truy cập Atlas rồi thử lại.";
        retryAt = now() + 5000;
        return null;
      } finally {
        connecting = null;
      }
    })();
    return connecting;
  }
  const sessions = new Map();
  const attempts = new Map();
  const secret = randomBytes(32).toString("base64url");
  const cookie = (id, request, expire = false) => {
    const isHttps =
      new URL(request.url).protocol === "https:" ||
      (env.RENDER_EXTERNAL_URL || env.PUBLIC_ORIGIN || "").startsWith(
        "https://",
      );
    return `russo.session=${id}; Path=/; HttpOnly; SameSite=Strict${isHttps ? "; Secure" : ""}${expire ? "; Max-Age=0" : ""}`;
  };
  const expireSessions = async () => {
    for (const [id, session] of sessions)
      if (session.expires <= now()) {
        sessions.delete(id);
        await session.connection.close().catch(() => {});
      }
    for (const [key, value] of attempts)
      if (value.reset <= now()) attempts.delete(key);
  };
  const cleanup = setInterval(() => {
    void expireSessions();
  }, 60000);
  cleanup.unref();
  return {
    async fetch(request, remoteAddress = "local") {
      if (Number(request.headers.get("content-length")) > MAX_BODY)
        return json({ error: "Dữ liệu quá dài." }, 413);
      // Route Handlers also accept chunked bodies without Content-Length.
      // Bound the stream before cloning or parsing it, as the old HTTP server did.
      if (request.body) {
        const reader = request.body.getReader();
        const chunks = [];
        let size = 0;
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > MAX_BODY) {
              void reader.cancel().catch(() => {});
              return json({ error: "Dữ liệu quá dài." }, 413);
            }
            chunks.push(value);
          }
        } catch {
          return json({ error: "Dữ liệu không hợp lệ." }, 400);
        } finally {
          reader.releaseLock();
        }
        // NextRequest exposes the public host via its URL getter; copying the
        // internal Request URL can instead use the bind address (127.0.0.1).
        request = new Request(request.url, {
          method: request.method,
          headers: request.headers,
          signal: request.signal,
          body: Buffer.concat(chunks),
        });
      }
      await expireSessions();
      const url = new URL(request.url);
      const id = sessionId(request);
      const session = managed ? null : sessions.get(id);
      if (url.pathname.startsWith("/api/")) {
        if (!["GET", "POST"].includes(request.method))
          return json({ error: "Phương thức không hỗ trợ." }, 405);
        if (!hasSameOrigin(request, env))
          return json({ error: "Nguồn yêu cầu không hợp lệ." }, 403);
      }
      const connection = managed
        ? await ensureConfiguredConnection(url.pathname === "/api/db/connect")
        : session?.connection;
      let user = null;
      let accountsConfigured = false;
      if (requireAccounts && connection) {
        try {
          accountsConfigured = await connection.accounts.configured();
          user = await connection.accounts.getUser(accountToken(request));
        } catch {
          return json(
            {
              error: "Không đọc được tài khoản. Hãy kiểm tra kết nối MongoDB.",
            },
            503,
          );
        }
      }
      if (url.pathname === "/api/status")
        return json({
          ai: !!env.OPENAI_API_KEY,
          dbSupported: true,
          dbConnected: !!connection,
          dbManaged: managed,
          dbConfigured: configured,
          authRequired: requireAccounts,
          accountsConfigured,
          user,
          ...(managed && !connection ? { dbError: databaseError } : {}),
          cluster: CLUSTER,
          database: DATABASE,
        });
      if (url.pathname.startsWith("/api/auth/")) {
        if (!requireAccounts || !connection)
          return json({ error: "Cần kết nối MongoDB để dùng tài khoản." }, 503);
        if (request.method !== "POST")
          return json({ error: "Phương thức không hỗ trợ." }, 405);
        const path = url.pathname;
        if (
          ![
            "/api/auth/setup",
            "/api/auth/login",
            "/api/auth/logout",
            "/api/auth/forgot-password",
            "/api/auth/security",
          ].includes(path)
        )
          return json({ error: "Không tìm thấy chức năng." }, 404);
        if (path === "/api/auth/logout") {
          try {
            await connection.accounts.logout(accountToken(request));
            return json({ user: null }, 200, {
              "Set-Cookie": accountCookie("", request, true, env),
            });
          } catch {
            return json({ error: "Không đăng xuất được. Hãy thử lại." }, 503);
          }
        }
        if (path === "/api/auth/security") {
          if (!user)
            return json(
              { error: "Hãy đăng nhập để tiếp tục.", code: "AUTH_REQUIRED" },
              401,
            );
          try {
            const text = await request.text();
            if (text.length > 4096)
              return json({ error: "Dữ liệu quá dài." }, 400);
            let body;
            try {
              body = JSON.parse(text);
            } catch {
              return json({ error: "Dữ liệu không hợp lệ." }, 400);
            }
            if (body?.action === "generate-recovery") {
              return json(
                await connection.accounts.generateRecoveryCode(user.id),
              );
            }
            if (body?.action === "change-password") {
              const result = await connection.accounts.changePassword(
                user.id,
                body,
              );
              const token = await connection.accounts.createSession(
                result.user,
              );
              return json({ changed: true }, 200, {
                "Set-Cookie": accountCookie(token, request, false, env),
              });
            }
            return json({ error: "Thao tác bảo mật không hợp lệ." }, 400);
          } catch (error) {
            return json(
              {
                error: error.status
                  ? error.message
                  : "Không cập nhật được bảo mật tài khoản. Hãy thử lại.",
              },
              error.status || 503,
            );
          }
        }
        if (path === "/api/auth/setup" && accountsConfigured)
          return json(
            { error: "Tài khoản đã được thiết lập. Hãy đăng nhập." },
            409,
          );
        if (path === "/api/auth/forgot-password" && !accountsConfigured)
          return json({ error: "Chưa thiết lập tài khoản." }, 409);
        const key = `auth:${remoteAddress}`;
        const attempt = attempts.get(key) || { count: 0, reset: now() + 60000 };
        if (attempt.count >= 10)
          return json(
            { error: "Đã thử quá nhiều lần. Hãy chờ một phút." },
            429,
          );
        attempt.count++;
        attempts.set(key, attempt);
        try {
          const text = await request.text();
          if (text.length > 4096)
            return json({ error: "Dữ liệu đăng nhập quá dài." }, 400);
          let body;
          try {
            body = JSON.parse(text);
          } catch {
            return json({ error: "Dữ liệu không hợp lệ." }, 400);
          }
          if (path === "/api/auth/forgot-password") {
            if (body?.action === "request")
              return json(await connection.accounts.requestPasswordReset(body));
            if (body?.action === "reset-with-code")
              return json(
                await connection.accounts.resetPasswordWithCode(body),
              );
            if (body?.action === "reset-with-master") {
              const expectedMaster =
                env.RECOVERY_KEY || databaseSettings?.password || "";
              if (!expectedMaster)
                return json(
                  { error: "Chưa cấu hình khóa khôi phục hệ thống." },
                  403,
                );
              const provided =
                typeof body?.masterKey === "string" ? body.masterKey : "";
              const valid =
                provided.length > 0 &&
                provided.length <= 1024 &&
                timingSafeEqual(
                  createHash("sha256").update(provided).digest(),
                  createHash("sha256").update(expectedMaster).digest(),
                );
              if (!valid)
                return json(
                  { error: "Khóa khôi phục hệ thống không đúng." },
                  401,
                );
              return json(
                await connection.accounts.resetPasswordWithMaster(body),
              );
            }
            return json(
              { error: "Thao tác khôi phục mật khẩu không hợp lệ." },
              400,
            );
          }
          const authenticated = path.endsWith("/setup")
            ? await connection.accounts.setup(body)
            : await connection.accounts.login(body);
          const token = await connection.accounts.createSession(authenticated);
          return json({ user: authenticated }, 200, {
            "Set-Cookie": accountCookie(token, request, false, env),
          });
        } catch (error) {
          return json(
            {
              error: error.status
                ? error.message
                : "Không lưu hoặc đọc được tài khoản. Hãy thử lại.",
            },
            error.status || 503,
          );
        }
      }
      if (url.pathname === "/api/blog") {
        if (!["GET", "POST"].includes(request.method))
          return json({ error: "Phương thức không hỗ trợ." }, 405);
        let query = {};
        if (request.method === "GET") {
          query = Object.fromEntries(url.searchParams.entries());
        } else {
          try {
            query = await request.json();
          } catch {
            return json({ error: "Dữ liệu không hợp lệ." }, 400);
          }
        }
        if (!connection?.blog)
          return json({
            posts: [],
            total: 0,
            categoryCounts: { all: 0 },
            hasMore: false,
            fromDb: false,
          });
        try {
          if (query?.slug) {
            const post = await connection.blog.getBySlug(String(query.slug));
            return post
              ? json({ post, fromDb: true })
              : json({ error: "Không tìm thấy bài viết." }, 404);
          }
          const data = await connection.blog.listPublic({
            category: query?.category || "all",
            level: query?.level || "",
            search: query?.search || "",
            limit: query?.limit || 12,
            offset: query?.offset || 0,
          });
          return json({ ...data, fromDb: true });
        } catch {
          return json({ error: "Không tải được danh sách bài viết." }, 503);
        }
      }
      if (url.pathname === "/api/speech/tts") {
        return service.fetch(request, env);
      }
      if (requireAccounts && !url.pathname.startsWith("/api/db/")) {
        if (!user)
          return json(
            { error: "Hãy đăng nhập để tiếp tục.", code: "AUTH_REQUIRED" },
            401,
          );
        if (
          url.pathname.startsWith("/api/exams/seed") ||
          url.pathname === "/api/exam"
        ) {
          let body;
          try {
            body = await request.clone().json();
          } catch {
            return json({ error: "Dữ liệu không hợp lệ." }, 400);
          }
          if (
            user.role !== "teacher" &&
            (url.pathname.startsWith("/api/exams/seed") || body?.fresh)
          )
            return json(
              {
                error: "Chỉ tài khoản ra đề mới được tạo hoặc thêm đề vào kho.",
              },
              403,
            );
        }
      }
      if (url.pathname.startsWith("/api/admin/"))
        return handleAdmin(request, connection, user, env);
      if (url.pathname === "/api/db/connect") {
        if (request.method !== "POST")
          return json({ error: "Phương thức không hỗ trợ." }, 405);
        if (managed)
          return connection
            ? json({ connected: true, database: DATABASE })
            : json(
                {
                  error:
                    databaseError ||
                    "Chưa cấu hình kết nối MongoDB trong appsettings.local.json.",
                  code: "DB_CONFIG_REQUIRED",
                },
                503,
              );
        const attempt = attempts.get(remoteAddress) || {
          count: 0,
          reset: now() + 60000,
        };
        if (attempt.count >= 6)
          return json(
            { error: "Đã thử kết nối nhiều lần. Hãy chờ một phút." },
            429,
          );
        attempt.count++;
        attempts.set(remoteAddress, attempt);
        let body;
        try {
          const text = await request.text();
          if (text.length > 4096)
            return json({ error: "Thông tin kết nối quá dài." }, 400);
          body = JSON.parse(text);
        } catch {
          return json({ error: "Dữ liệu không hợp lệ." }, 400);
        }
        if (
          !body ||
          typeof body.username !== "string" ||
          !body.username.trim() ||
          body.username.length > 256 ||
          typeof body.password !== "string" ||
          !body.password ||
          body.password.length > 1024
        )
          return json(
            { error: "Hãy nhập username và password MongoDB hợp lệ." },
            400,
          );
        if (sessions.size >= 20)
          return json(
            { error: "Máy chủ đang có nhiều phiên kết nối. Hãy thử lại sau." },
            503,
          );
        let manualConnection;
        try {
          manualConnection = await connect(body.username.trim(), body.password);
        } catch {
          return json(
            {
              error:
                "Không kết nối được MongoDB. Kiểm tra username, password, quyền readWrite trên russian_trainer và IP trong Atlas Network Access.",
            },
            503,
          );
        }
        if (session) {
          sessions.delete(id);
          await session.connection.close().catch(() => {});
        }
        const nextId = randomBytes(32).toString("base64url");
        sessions.set(nextId, {
          connection: manualConnection,
          expires: now() + SESSION_MS,
        });
        return json({ connected: true, database: DATABASE }, 200, {
          "Set-Cookie": cookie(nextId, request),
        });
      }
      if (url.pathname === "/api/db/disconnect") {
        if (request.method !== "POST")
          return json({ error: "Phương thức không hỗ trợ." }, 405);
        if (managed)
          return json(
            { error: "Kết nối MongoDB được quản lý trong cấu hình dự án." },
            409,
          );
        if (session) {
          sessions.delete(id);
          await session.connection.close().catch(() => {});
        }
        return json({ connected: false }, 200, {
          "Set-Cookie": cookie("", request, true),
        });
      }
      if (
        (url.pathname === "/api/exam/draft" ||
          url.pathname === "/api/preferences" ||
          url.pathname === "/api/stats") &&
        !connection
      )
        return json(
          {
            error: "Hãy kết nối MongoDB để đồng bộ dữ liệu.",
            code: "DB_REQUIRED",
          },
          401,
        );
      if (
        url.pathname === "/api/exam" ||
        url.pathname === "/api/grade" ||
        url.pathname === "/api/check" ||
        url.pathname === "/api/exams" ||
        url.pathname === "/api/exams/seed" ||
        url.pathname.startsWith("/api/history")
      ) {
        let body;
        try {
          body = await request.clone().json();
        } catch {
          return json({ error: "Dữ liệu không hợp lệ." }, 400);
        }
        const needsDatabase =
          url.pathname.startsWith("/api/history") ||
          url.pathname.startsWith("/api/exams") ||
          (url.pathname === "/api/exam"
            ? body?.mode === "ai"
            : typeof body?.token === "string");
        if (needsDatabase && !connection)
          return json(
            {
              error: "Hãy kết nối MongoDB trước khi dùng đề AI hoặc đề đã lưu.",
              code: "DB_REQUIRED",
            },
            401,
          );
      }
      return service.fetch(request, {
        ...env,
        EXAM_SECRET: user
          ? createHmac("sha256", secret).update(user.id).digest("hex")
          : secret,
        ...(connection
          ? {
              EXAM_STORE: user ? connection.forUser(user.id) : connection.store,
            }
          : {}),
      });
    },
    async getBlogStore() {
      const connection = await ensureConfiguredConnection();
      return connection?.blog || null;
    },
    async close() {
      clearInterval(cleanup);
      if (connecting) await connecting;
      if (configuredConnection) await configuredConnection.close();
      configuredConnection = null;
      await Promise.all(
        [...sessions.values()].map((s) => s.connection.close()),
      );
      sessions.clear();
    },
  };
}
