import {
  authRequired,
  failure,
  invalidBody,
  json,
  methodNotAllowed,
} from "./respond.mjs";
import { handleDbRoute } from "./db-routes.mjs";
import {
  isStudyRoute,
  requiredPermissionsFor,
  routeNeedsDatabase,
} from "./routes.mjs";
import { handshakeRequest, hasSameOrigin } from "./request-origin.mjs";
import { readBytes } from "./read-bytes.mjs";
import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { accountCookie, accountToken, sessionKey } from "../auth/accounts.mjs";
import { createGoogleLogin } from "../auth/google.mjs";
import { handleAdmin } from "../admin/admin.mjs";
import { handleChat } from "../chat/chat.mjs";
import { handleSocial } from "../social/social.mjs";
import { sharedOf } from "../social/social-context.mjs";
import { createAssistant, handleAssistant } from "../assistant/assistant.mjs";
import { createTranslator } from "../assistant/translator.mjs";
import { createCalls } from "../chat/chat-calls.mjs";
import { createChatHub } from "../chat/chat-hub.mjs";
import {
  createNotifier,
  handleNotifications,
} from "../notifications/notifications.mjs";
import { createAlerts } from "../notifications/alerts.mjs";
import { createActivityLog } from "../activity/activity-log.mjs";
import { activityPageOf } from "../../shared/activity.js";
import { hasPermissions } from "../../shared/permissions.js";
import { connectDatabase, CLUSTER, DATABASE } from "../db/database.mjs";
import {
  decodeAvatarImage,
  deleteCloudinaryAvatar,
  uploadAvatarToCloudinary,
} from "../media/cloudinary.mjs";

const SESSION_MS = 4 * 60 * 60 * 1000;
const MAX_BODY = 1500000;
const MAX_AUDIO_JSON_BODY = 3200000;
const MAX_FORM_BODY = 4096;
const RATE_WINDOW_MS = 60000;
// Per-client limits; the shared ceilings bound clients that rotate addresses.
const AUTH_LIMIT = 10;
const AUTH_GLOBAL_LIMIT = 200;
const CONNECT_LIMIT = 6;
// Per minute and user, by what they do in the chat.
const CHAT_LIMITS = {
  send: 30,
  act: 90,
  typing: 40,
  search: 30,
  upload: 30,
  call: 10,
};
// The same for the community. Visitors without an account count by address,
// with every picture they load.
const SOCIAL_LIMITS = {
  post: 10,
  comment: 30,
  act: 120,
  search: 30,
  upload: 40,
  guest: 400,
};
// Attachments are larger than other requests, so these paths read their body
// themselves, once they know who is asking.
const UPLOAD_PATHS = ["/api/chat/upload", "/api/social/upload"];
const FEEDBACK_LIMIT = 10;
const ANNOUNCE_LIMIT = 5;
const ALERTS_MS = 5 * 60 * 1000;
const ASSISTANT_LIMIT = 40;
// Each translation is a paid call: cap both per-minute and per-day.
const TRANSLATION_LIMIT = 15;
const TRANSLATION_DAILY_LIMIT = 200;
const DAY_WINDOW_MS = 24 * 60 * 60 * 1000;
const AVATAR_LIMIT = 10;
const PAGE_LIMIT = 60;
const AUTH_PATHS = [
  "/api/auth/setup",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/forgot-password",
  "/api/auth/security",
];
/** Parses a small JSON form body; resolves to `{ response }` when it is unusable. */
async function readForm(request, tooLong = "Dữ liệu quá dài.") {
  const text = await request.text();
  if (text.length > MAX_FORM_BODY)
    return { response: json({ error: tooLong }, 400) };
  try {
    return { body: JSON.parse(text) };
  } catch {
    return { response: invalidBody() };
  }
}
const sessionId = (request) =>
  request.headers
    .get("cookie")
    ?.split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith("russo.session="))
    ?.slice("russo.session=".length);

/** The API, with a log of what signed-in people do with it. */
export function createBackend(options) {
  const api = createApi(options);
  const activityLog = createActivityLog();
  return {
    ...api,
    async fetch(request, remoteAddress = "local") {
      const seen = { remoteAddress };
      const response = await api.fetch(request, remoteAddress, seen);
      activityLog.add(request, response, seen);
      return response;
    },
    activitySettled: activityLog.settled,
    async close() {
      await activityLog.settled();
      await api.close();
    },
  };
}

function createApi({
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
  const chatHub = createChatHub({ now });
  const calls = createCalls({ hub: chatHub, now });
  const assistant = createAssistant({ now });
  const translator = createTranslator({ env });
  // Exam tokens are stored with drafts, so the sealing key has to survive a
  // restart whenever stable key material is configured.
  const secretSource = env.EXAM_SECRET;
  const secret = secretSource
    ? createHmac("sha256", secretSource)
        .update("russo.exam-token.v1")
        .digest("base64url")
    : randomBytes(32).toString("base64url");
  const google = createGoogleLogin({ env, now, secret });
  /** Counts one attempt against `key`; true once the window's limit is spent. */
  const rateLimited = (key, limit, windowMs = RATE_WINDOW_MS) => {
    const t = now();
    let attempt = attempts.get(key);
    if (!attempt || attempt.reset <= t) {
      attempt = { count: 0, reset: t + windowMs };
    }
    if (attempt.count >= limit) {
      attempts.set(key, attempt);
      return true;
    }
    attempt.count++;
    attempts.set(key, attempt);
    return false;
  };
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
  async function handleAuth(
    request,
    path,
    { accounts, user, accountsConfigured, remoteAddress },
  ) {
    if (request.method !== "POST") return methodNotAllowed();
    if (!AUTH_PATHS.includes(path))
      return json({ error: "Không tìm thấy chức năng." }, 404);
    const sessionCookie = (token) => ({
      "Set-Cookie": accountCookie(token, request, !token, env),
    });
    if (path === "/api/auth/logout") {
      try {
        await accounts.logout(accountToken(request));
        return json({ user: null }, 200, sessionCookie(""));
      } catch {
        return json({ error: "Không đăng xuất được. Hãy thử lại." }, 503);
      }
    }
    const tooManyAttempts = () =>
      json({ error: "Đã thử quá nhiều lần. Hãy chờ một phút." }, 429);
    if (path === "/api/auth/security") {
      if (!user) return authRequired();
      // The current password is checked here, so a stolen session must not be
      // able to guess it without bound.
      if (rateLimited(`security:${user.id}`, AUTH_LIMIT))
        return tooManyAttempts();
      try {
        const { body, response } = await readForm(request);
        if (response) return response;
        if (body?.action === "generate-recovery")
          return json(await accounts.generateRecoveryCode(user.id));
        if (body?.action === "unlink-google")
          return json(await accounts.unlinkGoogle(user.id));
        if (body?.action === "change-password") {
          const result = await accounts.changePassword(user.id, body);
          const token = await accounts.createSession(result.user);
          return json({ changed: true }, 200, sessionCookie(token));
        }
        return json({ error: "Thao tác bảo mật không hợp lệ." }, 400);
      } catch (error) {
        return failure(
          error,
          "Không cập nhật được bảo mật tài khoản. Hãy thử lại.",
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
    if (
      rateLimited(`auth:${remoteAddress}`, AUTH_LIMIT) ||
      (path !== "/api/auth/login" && rateLimited("auth:*", AUTH_GLOBAL_LIMIT))
    )
      return tooManyAttempts();
    try {
      const { body, response } = await readForm(
        request,
        "Dữ liệu đăng nhập quá dài.",
      );
      if (response) return response;
      if (path === "/api/auth/setup") {
        const expectedSetupToken =
          typeof env.SETUP_TOKEN === "string" ? env.SETUP_TOKEN.trim() : "";
        if (expectedSetupToken || env.NODE_ENV === "production") {
          if (!expectedSetupToken) {
            return json(
              {
                error:
                  "Cần cấu hình SETUP_TOKEN trên máy chủ để thiết lập tài khoản lần đầu.",
              },
              403,
            );
          }
          const providedSetupToken =
            typeof body?.setupToken === "string"
              ? body.setupToken
              : request.headers.get("x-setup-token") || "";
          const validSetup =
            providedSetupToken.length > 0 &&
            providedSetupToken.length <= 512 &&
            timingSafeEqual(
              createHash("sha256").update(providedSetupToken).digest(),
              createHash("sha256").update(expectedSetupToken).digest(),
            );
          if (!validSetup) {
            return json({ error: "Khóa thiết lập không đúng." }, 403);
          }
        }
      }
      if (path === "/api/auth/forgot-password")
        return await resetPassword(accounts, body);
      const authenticated = path.endsWith("/setup")
        ? await accounts.setup(body)
        : await accounts.login(body, { clientKey: remoteAddress });
      const token = await accounts.createSession(authenticated);
      return json({ user: authenticated }, 200, sessionCookie(token));
    } catch (error) {
      return failure(error, "Không lưu hoặc đọc được tài khoản. Hãy thử lại.");
    }
  }
  async function resetPassword(accounts, body) {
    if (body?.action === "request")
      return json(await accounts.requestPasswordReset(body));
    if (body?.action === "reset-with-code")
      return json(await accounts.resetPasswordWithCode(body));
    if (body?.action !== "reset-with-master")
      return json({ error: "Thao tác khôi phục mật khẩu không hợp lệ." }, 400);
    const expectedMaster = env.RECOVERY_KEY || "";
    if (!expectedMaster)
      return json({ error: "Chưa cấu hình khóa khôi phục hệ thống." }, 403);
    const provided = typeof body.masterKey === "string" ? body.masterKey : "";
    const valid =
      provided.length > 0 &&
      provided.length <= 1024 &&
      timingSafeEqual(
        createHash("sha256").update(provided).digest(),
        createHash("sha256").update(expectedMaster).digest(),
      );
    if (!valid)
      return json({ error: "Khóa khôi phục hệ thống không đúng." }, 401);
    return json(await accounts.resetPasswordWithMaster(body));
  }
  async function handleBlog(request, url, blog) {
    let query;
    if (request.method === "GET") {
      query = Object.fromEntries(url.searchParams.entries());
    } else {
      try {
        query = await request.json();
      } catch {
        return invalidBody();
      }
    }
    if (!blog)
      return json({
        posts: [],
        total: 0,
        categoryCounts: { all: 0 },
        hasMore: false,
        fromDb: false,
      });
    try {
      if (query?.slug) {
        const post = await blog.getBySlug(String(query.slug).slice(0, 200));
        return post
          ? json({ post, fromDb: true })
          : json({ error: "Không tìm thấy bài viết." }, 404);
      }
      // Anyone can call this route: keep paging and search within sane bounds.
      const offset = Math.trunc(Number(query?.offset));
      const data = await blog.listPublic({
        category: query?.category || "all",
        level: String(query?.level || "").slice(0, 20),
        search: String(query?.search || "").slice(0, 120),
        limit: query?.limit || 12,
        offset: offset > 0 && offset <= 100000 ? offset : 0,
      });
      return json({ ...data, fromDb: true });
    } catch {
      return json({ error: "Không tải được danh sách bài viết." }, 503);
    }
  }
  const cleanup = setInterval(() => {
    void expireSessions();
  }, 60000);
  cleanup.unref();
  let alerting = false;
  const alerts = setInterval(async () => {
    if (!managed || alerting) return;
    alerting = true;
    try {
      const connection = await ensureConfiguredConnection();
      if (connection?.notifications)
        await createAlerts(connection, chatHub, now).run();
    } finally {
      alerting = false;
    }
  }, ALERTS_MS);
  alerts.unref();
  return {
    /** Leaves in `seen` what the activity log needs to know. */
    async fetch(request, remoteAddress, seen) {
      const url = new URL(request.url);
      // Bound the stream before cloning or parsing it, as the old HTTP server
      // did.
      if (request.body && !UPLOAD_PATHS.includes(url.pathname)) {
        let body;
        const maxBytes =
          url.pathname === "/api/admin/questions"
            ? MAX_AUDIO_JSON_BODY
            : MAX_BODY;
        try {
          body = await readBytes(request, maxBytes);
        } catch {
          return json({ error: "Dữ liệu không hợp lệ." }, 400);
        }
        if (!body) return json({ error: "Dữ liệu quá dài." }, 413);
        seen.body = body;
        // NextRequest exposes the public host via its URL getter; copying the
        // internal Request URL can instead use the bind address (127.0.0.1).
        request = new Request(request.url, {
          method: request.method,
          headers: request.headers,
          signal: request.signal,
          body,
        });
      }
      const id = sessionId(request);
      const rawSession = managed ? null : sessions.get(id);
      if (rawSession && rawSession.expires <= now()) {
        sessions.delete(id);
        void rawSession.connection.close().catch(() => {});
      }
      const session =
        rawSession && rawSession.expires > now() ? rawSession : null;
      if (url.pathname.startsWith("/api/")) {
        if (!["GET", "POST"].includes(request.method))
          return methodNotAllowed();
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
          if (typeof connection.accounts.statusAndUser === "function") {
            const auth = await connection.accounts.statusAndUser(
              accountToken(request),
              { fresh: url.pathname === "/api/status" },
            );
            accountsConfigured = auth.configured;
            user = auth.user;
          } else {
            accountsConfigured = await connection.accounts.configured();
            user = await connection.accounts.getUser(accountToken(request));
          }
        } catch {
          return json(
            {
              error: "Không đọc được tài khoản. Hãy kiểm tra kết nối MongoDB.",
            },
            503,
          );
        }
      }
      Object.assign(seen, { connection, user });
      if (url.pathname === "/api/status")
        return json({
          ai: !!env.OPENAI_API_KEY,
          dbSupported: true,
          dbConnected: !!connection,
          dbManaged: managed,
          dbConfigured: configured,
          authRequired: requireAccounts,
          accountsConfigured,
          google: google.enabled(),
          user,
          ...(managed && !connection ? { dbError: databaseError } : {}),
          // Connection details help whoever operates the app; visitors of the
          // public blog have no use for the cluster host.
          ...(!requireAccounts || user?.isAdmin
            ? { cluster: CLUSTER, database: DATABASE }
            : {}),
        });
      if (/^\/api\/auth\/google(\/callback)?$/.test(url.pathname)) {
        if (request.method !== "GET") return methodNotAllowed();
        return google.handle(request, {
          connection: accountsConfigured ? connection : null,
          user,
          onSignIn: (activity) => {
            seen.signedIn = activity;
          },
          rateLimited: () =>
            rateLimited(`google:${remoteAddress}`, AUTH_LIMIT) ||
            rateLimited("google:*", AUTH_GLOBAL_LIMIT),
        });
      }
      if (url.pathname.startsWith("/api/auth/")) {
        if (!requireAccounts || !connection)
          return json({ error: "Cần kết nối MongoDB để dùng tài khoản." }, 503);
        return handleAuth(request, url.pathname, {
          accounts: connection.accounts,
          user,
          accountsConfigured,
          remoteAddress,
        });
      }
      if (url.pathname === "/api/blog")
        return handleBlog(request, url, connection?.blog);
      if (url.pathname.startsWith("/api/social/")) {
        if (!connection?.social)
          return json(
            { error: "Hệ thống chưa kết nối được cơ sở dữ liệu." },
            503,
          );
        return handleSocial(request, {
          connection,
          user,
          hub: chatHub,
          calls,
          env,
          fileSecret: secret,
          now,
          notifier: createNotifier(connection, chatHub),
          limited: (kind) =>
            rateLimited(
              `social-${kind}:${user?.id || remoteAddress}`,
              SOCIAL_LIMITS[kind],
            ),
        });
      }
      if (url.pathname === "/api/feedback") {
        if (!connection?.feedback)
          return json(
            { error: "Hệ thống chưa kết nối được cơ sở dữ liệu." },
            503,
          );
        if (request.method === "GET") {
          if (!user) return authRequired();
          try {
            const offset = Math.trunc(Number(url.searchParams.get("offset")));
            return json(
              await connection.feedback.listMine(user, {
                state: url.searchParams.get("state") || "all",
                search: String(url.searchParams.get("search") || "").slice(
                  0,
                  120,
                ),
                offset: offset > 0 && offset <= 100000 ? offset : 0,
                limit: url.searchParams.get("limit") || 20,
              }),
            );
          } catch (error) {
            return failure(error, "Không tải được danh sách góp ý của bạn.");
          }
        }
        if (request.method !== "POST") return methodNotAllowed();
        if (
          rateLimited(`feedback:${remoteAddress}`, FEEDBACK_LIMIT) ||
          rateLimited("feedback:*", 40)
        )
          return json(
            { error: "Bạn gửi góp ý quá nhanh. Hãy chờ một lát rồi thử lại." },
            429,
          );
        const { body, response } = await readForm(
          request,
          "Nội dung góp ý quá dài.",
        );
        if (response) return response;
        if (
          !user &&
          typeof body?.website === "string" &&
          body.website.trim().length > 0
        ) {
          return json({ feedback: { id: "ignored", status: "new" } });
        }
        try {
          const saved = await connection.feedback.submit(body, user);
          await createNotifier(connection, chatHub).feedbackSubmitted(
            saved.feedback,
            user,
          );
          return json(saved);
        } catch (error) {
          return failure(error, "Không lưu được góp ý. Hãy thử lại.");
        }
      }
      if (url.pathname === "/api/assistant")
        return handleAssistant(request, {
          assistant,
          translator,
          connection,
          user,
          mayTranslate: !!user || !requireAccounts,
          env,
          rateLimited: (translating) =>
            translating
              ? rateLimited(
                  `translate:${user?.id || remoteAddress}`,
                  TRANSLATION_LIMIT,
                ) ||
                rateLimited(
                  `translate-day:${user?.id || remoteAddress}`,
                  TRANSLATION_DAILY_LIMIT,
                  DAY_WINDOW_MS,
                )
              : rateLimited(
                  `assistant:${user?.id || remoteAddress}`,
                  ASSISTANT_LIMIT,
                ),
        });
      if (url.pathname === "/api/speech/tts") {
        if (requireAccounts && !user)
          return connection
            ? authRequired()
            : json(
                {
                  error:
                    databaseError ||
                    "Chưa kết nối được MongoDB. Hãy thử lại sau.",
                  code: "DB_REQUIRED",
                },
                401,
              );
        if (
          rateLimited(`tts:${user?.id || remoteAddress}`, 30) ||
          rateLimited("tts:*", 120)
        ) {
          return json(
            {
              error:
                "Bạn nghe phát âm quá nhanh. Hãy chờ một phút rồi thử lại.",
            },
            429,
          );
        }
        return service.fetch(request, {
          ...env,
          ...(connection?.store ? { EXAM_STORE: connection.store } : {}),
        });
      }
      let parsedJsonBody;
      let hasParsedJsonBody = false;
      const readJsonBodyOnce = () => {
        if (hasParsedJsonBody) return parsedJsonBody;
        hasParsedJsonBody = true;
        if (!seen.body) {
          throw new SyntaxError("Empty body");
        }
        parsedJsonBody = JSON.parse(seen.body.toString("utf8"));
        return parsedJsonBody;
      };
      if (requireAccounts && !url.pathname.startsWith("/api/db/")) {
        if (!user)
          return connection
            ? authRequired()
            : json(
                {
                  error:
                    databaseError ||
                    "Chưa kết nối được MongoDB. Hãy thử lại sau.",
                  code: "DB_REQUIRED",
                },
                401,
              );
        if (
          url.pathname.startsWith("/api/exams/seed") ||
          url.pathname === "/api/exam"
        ) {
          let body;
          try {
            body = readJsonBodyOnce();
          } catch {
            return invalidBody();
          }
          const required = requiredPermissionsFor(url.pathname, body);
          if (!hasPermissions(user, required))
            return json(
              {
                error:
                  "Tài khoản của bạn chưa được cấp quyền tạo hoặc thêm đề vào kho.",
                code: "FORBIDDEN",
              },
              403,
            );
        }
        if (user.isAdmin && isStudyRoute(url.pathname)) {
          return json(
            {
              error:
                "Tài khoản quản trị chỉ thực hiện chức năng quản lý, không tham gia học tập.",
              code: "ADMIN_NO_STUDY",
            },
            403,
          );
        }
      }
      if (url.pathname === "/api/assignments") {
        if (!user) return authRequired();
        if (request.method !== "GET") return methodNotAllowed();
        if (!connection?.admin?.studentAssignments) {
          return json(
            { error: "Hệ thống chưa kết nối được cơ sở dữ liệu." },
            503,
          );
        }
        try {
          return json(await connection.admin.studentAssignments(user));
        } catch (error) {
          return failure(error, "Không tải được danh sách bài tập được giao.");
        }
      }
      if (url.pathname === "/api/vocab") {
        if (!user) return authRequired();
        if (request.method !== "POST") return methodNotAllowed();
        if (!connection?.vocab?.manage) {
          return json(
            {
              error: "Hãy kết nối MongoDB để dùng sổ từ vựng.",
              code: "DB_REQUIRED",
            },
            401,
          );
        }
        const { body, response } = await readForm(request);
        if (response) return response;
        try {
          return json(await connection.vocab.manage(user, body));
        } catch (error) {
          return failure(error, "Không xử lý được sổ từ vựng.");
        }
      }
      // The one thing the log cannot see by itself: pages open in the browser.
      if (url.pathname === "/api/activity") {
        if (!user) return authRequired();
        if (request.method !== "POST") return methodNotAllowed();
        if (rateLimited(`page:${user.id}`, PAGE_LIMIT))
          return json({ error: "Bạn mở quá nhiều trang." }, 429);
        const { body, response } = await readForm(request);
        if (response) return response;
        return activityPageOf(body?.path)
          ? json({ saved: true })
          : json({ error: "Trang không hợp lệ." }, 400);
      }
      if (url.pathname === "/api/menu") {
        if (!user) return authRequired();
        if (request.method !== "GET" && request.method !== "POST") {
          return methodNotAllowed();
        }
        if (!connection?.admin?.menu) {
          return json(
            { error: "Hệ thống chưa kết nối được cơ sở dữ liệu." },
            503,
          );
        }
        try {
          return json(await connection.admin.menu(user));
        } catch (error) {
          return failure(error, "Không tải được danh sách menu.");
        }
      }
      if (url.pathname.startsWith("/api/admin/"))
        return handleAdmin(
          request,
          connection,
          user,
          env,
          createNotifier(connection || undefined, chatHub),
        );
      if (url.pathname === "/api/profile/avatar") {
        if (!user) return authRequired();
        if (request.method !== "POST") return methodNotAllowed();
        if (rateLimited(`avatar:${user.id}`, AVATAR_LIMIT))
          return json(
            {
              error:
                "Bạn đổi ảnh đại diện quá nhiều lần. Hãy chờ một phút rồi thử lại.",
            },
            429,
          );
        if (!connection?.profile)
          return json(
            { error: "Hệ thống chưa kết nối được cơ sở dữ liệu." },
            503,
          );
        try {
          let body;
          try {
            body = await request.json();
          } catch {
            return invalidBody();
          }
          if (!body || typeof body !== "object" || Array.isArray(body)) {
            return invalidBody();
          }
          if (body.action === "remove") {
            await deleteCloudinaryAvatar({ userId: user.id, env });
            return json({
              profile: await connection.profile.saveProfile(
                user.id,
                { avatarUrl: "", avatarPublicId: "" },
                { trusted: true },
              ),
            });
          }
          const { buffer, mime } = decodeAvatarImage(body.image);
          const uploaded = await uploadAvatarToCloudinary({
            buffer,
            mime,
            userId: user.id,
            env,
          });
          return json({
            profile: await connection.profile.saveProfile(
              user.id,
              { avatarUrl: uploaded.url, avatarPublicId: uploaded.publicId },
              { trusted: true },
            ),
          });
        } catch (error) {
          return failure(error, "Không tải được ảnh đại diện lên Cloudinary.");
        }
      }
      if (url.pathname === "/api/profile") {
        if (!user) return authRequired();
        if (!connection?.profile)
          return json(
            { error: "Hệ thống chưa kết nối được cơ sở dữ liệu." },
            503,
          );
        try {
          if (request.method === "GET") {
            return json({
              profile: await connection.profile.getProfile(user.id),
            });
          }
          if (request.method === "POST") {
            const { body, response } = await readForm(
              request,
              "Thông tin hồ sơ quá dài.",
            );
            if (response) return response;
            return json({
              profile: await connection.profile.saveProfile(user.id, body),
            });
          }
          return methodNotAllowed();
        } catch (error) {
          return failure(error, "Không lưu được thông tin cá nhân.");
        }
      }
      if (url.pathname.startsWith("/api/push/")) {
        if (!user) return authRequired();
        if (!connection?.push)
          return json(
            { error: "Hệ thống chưa kết nối được cơ sở dữ liệu." },
            503,
          );
        try {
          if (url.pathname === "/api/push/config") {
            if (request.method !== "GET") return methodNotAllowed();
            return json({
              enabled: connection.push.enabled,
              publicKey: connection.push.publicKey,
              subscribed: await connection.push.hasSubscription(user.id),
            });
          }
          if (request.method !== "POST") return methodNotAllowed();
          const { body, response } = await readForm(
            request,
            "Dữ liệu đăng ký thông báo đẩy quá dài.",
          );
          if (response) return response;
          if (url.pathname === "/api/push/subscribe") {
            return json(
              await connection.push.upsert(user.id, body?.subscription, {
                userAgent: request.headers.get("user-agent") || "",
              }),
            );
          }
          if (url.pathname === "/api/push/unsubscribe") {
            return json(
              await connection.push.remove(user.id, body?.endpoint || ""),
            );
          }
          return json({ error: "Không tìm thấy chức năng." }, 404);
        } catch (error) {
          return failure(error, "Không cập nhật được thông báo đẩy.");
        }
      }
      if (url.pathname === "/api/notifications") {
        if (!user) return authRequired();
        if (request.method !== "POST") return methodNotAllowed();
        if (!connection?.notifications)
          return json(
            { error: "Hệ thống chưa kết nối được cơ sở dữ liệu." },
            503,
          );
        const { body, response } = await readForm(
          request,
          "Nội dung thông báo quá dài.",
        );
        if (response) return response;
        return handleNotifications(body, {
          connection,
          user,
          hub: chatHub,
          notifier: createNotifier(connection, chatHub),
          rateLimited: () => rateLimited(`announce:${user.id}`, ANNOUNCE_LIMIT),
        });
      }
      if (url.pathname.startsWith("/api/chat/")) {
        if (!user) return authRequired();
        return handleChat(request, {
          connection,
          user,
          hub: chatHub,
          calls,
          env,
          fileSecret: secret,
          resolveShared: sharedOf,
          now,
          limited: (kind) =>
            rateLimited(`chat-${kind}:${user.id}`, CHAT_LIMITS[kind]),
        });
      }
      if (url.pathname.startsWith("/api/db/")) {
        const dbResponse = await handleDbRoute(url.pathname, request, {
          managed,
          connection,
          database: DATABASE,
          databaseError,
          remoteAddress,
          rateLimited,
          connectLimit: CONNECT_LIMIT,
          sessionMs: SESSION_MS,
          readForm,
          connect,
          sessions,
          session,
          sessionId: id,
          now,
          cookie,
        });
        if (dbResponse) return dbResponse;
      }
      if (
        (url.pathname === "/api/exam/draft" ||
          url.pathname === "/api/preferences" ||
          url.pathname === "/api/stats" ||
          url.pathname === "/api/mistakes") &&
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
          body = readJsonBodyOnce();
        } catch {
          return invalidBody();
        }
        if (routeNeedsDatabase(url.pathname, body) && !connection)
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
    /** Lets signed-in users of this site receive chat events through `io`. */
    attachChat(io) {
      chatHub.attach(io, async (incoming) => {
        const request = handshakeRequest(incoming);
        if (!hasSameOrigin(request, env)) return null;
        const connection = await ensureConfiguredConnection();
        if (!connection) throw new Error("Database unavailable");
        const token = accountToken(request);
        const reload = () => connection.accounts.getUser(token);
        const user = await reload();
        if (!user) return null;
        const [invisible, conversations] = await Promise.all([
          connection.chat.invisibleUsers(),
          connection.chat.conversationsOf(user.id),
        ]);
        return {
          user,
          reload,
          sessionKey: token ? sessionKey(token) : user.id,
          invisible: invisible.has(user.id),
          blocked: conversations
            .filter((conversation) => conversation.blockedBy?.length)
            .flatMap(({ participants }) =>
              participants.filter((id) => id !== user.id),
            ),
        };
      });
    },
    async getBlogStore() {
      const connection = await ensureConfiguredConnection();
      return connection?.blog || null;
    },
    async close() {
      clearInterval(cleanup);
      clearInterval(alerts);
      calls.close();
      chatHub.close();
      if (connecting) await connecting;
      if (configuredConnection) await configuredConnection.close();
      configuredConnection = null;
      await Promise.all(
        [...sessions.values()].map((s) => s.connection.close().catch(() => {})),
      );
      sessions.clear();
    },
  };
}
