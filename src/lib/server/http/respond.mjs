export const json = (value, status = 200, headers = {}) =>
  new Response(JSON.stringify(value), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });

export const methodNotAllowed = () =>
  json({ error: "Phương thức không hỗ trợ." }, 405);

export const invalidBody = () => json({ error: "Dữ liệu không hợp lệ." }, 400);

export const authRequired = () =>
  json({ error: "Hãy đăng nhập để tiếp tục.", code: "AUTH_REQUIRED" }, 401);

export const failure = (error, fallback) =>
  json(
    {
      error: error?.status ? error.message : fallback,
      ...(error?.code === "AUTH_REQUIRED" ? { code: error.code } : {}),
    },
    error?.status || 503,
  );

export function isPlainObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export async function readJsonObject(request) {
  const body = await request.json().catch(() => null);
  return isPlainObject(body) ? body : null;
}
