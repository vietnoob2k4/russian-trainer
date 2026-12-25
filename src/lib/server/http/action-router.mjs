import { fail } from "./errors.mjs";
import { json, readJsonObject } from "./respond.mjs";

/**
 * Shared HTTP dispatcher for action-based POST endpoints (chat, social, notifications).
 */
export function createActionRouter({
  prefix,
  actions,
  guestActions = [],
  fallback = "Yêu cầu đang gặp trục trặc. Hãy thử lại.",
  onRequest,
  special = {},
}) {
  const guests = new Set(guestActions);
  return async function handle(request, ctx) {
    try {
      await onRequest?.(request, ctx);
      const { pathname } = new URL(request.url);
      for (const [subPrefix, handler] of Object.entries(special)) {
        if (pathname.startsWith(`${prefix}${subPrefix}`)) {
          return await handler(
            request,
            ctx,
            pathname.slice(prefix.length + subPrefix.length),
          );
        }
      }
      if (request.method !== "POST") {
        throw fail("Phương thức không hỗ trợ.", 405);
      }
      const name = pathname.slice(prefix.length);
      if (!Object.hasOwn(actions, name)) {
        throw fail("Không tìm thấy chức năng.", 404);
      }
      if (!ctx.user && !guests.has(name)) {
        throw fail("Hãy đăng nhập để tiếp tục.", 401, {
          code: "AUTH_REQUIRED",
        });
      }
      const body = await readJsonObject(request);
      if (!body) throw fail("Dữ liệu không hợp lệ.", 400);
      return json(await actions[name](ctx, body));
    } catch (error) {
      return json(
        {
          error: error?.status ? error.message : fallback,
          ...(error?.code === "AUTH_REQUIRED" ? { code: error.code } : {}),
        },
        error?.status || 503,
      );
    }
  };
}
