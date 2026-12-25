import { randomBytes } from "node:crypto";
import { json, methodNotAllowed } from "./respond.mjs";

/**
 * Isolated manual DB connect/disconnect endpoints used only for unmanaged local
 * sessions. Production and configured environments run with `managed: true`.
 */
export async function handleDbRoute(pathname, request, ctx) {
  const {
    managed,
    connection,
    database,
    databaseError,
    remoteAddress,
    rateLimited,
    connectLimit,
    sessionMs,
    readForm,
    connect,
    sessions,
    session,
    sessionId,
    now,
    cookie,
  } = ctx;
  if (request.method !== "POST") return methodNotAllowed();
  if (pathname === "/api/db/connect") {
    if (managed) {
      return connection
        ? json({ connected: true, database })
        : json(
            {
              error:
                databaseError ||
                "Chưa cấu hình kết nối MongoDB trong appsettings.local.json.",
              code: "DB_CONFIG_REQUIRED",
            },
            503,
          );
    }
    if (rateLimited(remoteAddress, connectLimit)) {
      return json(
        { error: "Đã thử kết nối nhiều lần. Hãy chờ một phút." },
        429,
      );
    }
    const { body, response } = await readForm(
      request,
      "Thông tin kết nối quá dài.",
    );
    if (response) return response;
    if (
      !body ||
      typeof body.username !== "string" ||
      !body.username.trim() ||
      body.username.length > 256 ||
      typeof body.password !== "string" ||
      !body.password ||
      body.password.length > 1024
    ) {
      return json(
        { error: "Hãy nhập username và password MongoDB hợp lệ." },
        400,
      );
    }
    if (sessions.size >= 20) {
      return json(
        { error: "Máy chủ đang có nhiều phiên kết nối. Hãy thử lại sau." },
        503,
      );
    }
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
      sessions.delete(sessionId);
      await session.connection.close().catch(() => {});
    }
    const nextId = randomBytes(32).toString("base64url");
    sessions.set(nextId, {
      connection: manualConnection,
      expires: now() + sessionMs,
    });
    return json({ connected: true, database }, 200, {
      "Set-Cookie": cookie(nextId, request),
    });
  }
  if (pathname === "/api/db/disconnect") {
    if (managed) {
      return json(
        { error: "Kết nối MongoDB được quản lý trong cấu hình dự án." },
        409,
      );
    }
    if (session) {
      sessions.delete(sessionId);
      await session.connection.close().catch(() => {});
    }
    return json({ connected: false }, 200, {
      "Set-Cookie": cookie("", request, true),
    });
  }
  return null;
}
