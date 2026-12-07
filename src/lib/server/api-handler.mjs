import { randomBytes } from "node:crypto";
import { connectDatabase, CLUSTER, DATABASE } from "./database.mjs";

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
} = {}) {
  const sessions = new Map();
  const attempts = new Map();
  const secret = randomBytes(32).toString("base64url");
  const cookie = (id, request, expire = false) =>
    `russo.session=${id}; Path=/; HttpOnly; SameSite=Strict${new URL(request.url).protocol === "https:" ? "; Secure" : ""}${expire ? "; Max-Age=0" : ""}`;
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
      const session = sessions.get(id);
      if (url.pathname.startsWith("/api/")) {
        if (!["GET", "POST"].includes(request.method))
          return json({ error: "Phương thức không hỗ trợ." }, 405);
        if (
          request.headers.get("origin") &&
          request.headers.get("origin") !== url.origin
        )
          return json({ error: "Nguồn yêu cầu không hợp lệ." }, 403);
      }
      if (url.pathname === "/api/status")
        return json({
          ai: !!env.OPENAI_API_KEY,
          dbSupported: true,
          dbConnected: !!session,
          cluster: CLUSTER,
          database: DATABASE,
        });
      if (url.pathname === "/api/db/connect") {
        if (request.method !== "POST")
          return json({ error: "Phương thức không hỗ trợ." }, 405);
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
        let connection;
        try {
          connection = await connect(body.username.trim(), body.password);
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
        sessions.set(nextId, { connection, expires: now() + SESSION_MS });
        return json({ connected: true, database: DATABASE }, 200, {
          "Set-Cookie": cookie(nextId, request),
        });
      }
      if (url.pathname === "/api/db/disconnect") {
        if (request.method !== "POST")
          return json({ error: "Phương thức không hỗ trợ." }, 405);
        if (session) {
          sessions.delete(id);
          await session.connection.close().catch(() => {});
        }
        return json({ connected: false }, 200, {
          "Set-Cookie": cookie("", request, true),
        });
      }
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
        if (needsDatabase && !session)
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
        EXAM_SECRET: secret,
        ...(session ? { EXAM_STORE: session.connection.store } : {}),
      });
    },
    async close() {
      clearInterval(cleanup);
      await Promise.all(
        [...sessions.values()].map((s) => s.connection.close()),
      );
      sessions.clear();
    },
  };
}
