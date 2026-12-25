const responseCache = new Map();

function buildError(data, fallback) {
  const err = new Error(data?.error || fallback);
  if (data?.code) err.code = data.code;
  return err;
}

/**
 * Shared client HTTP helper with timeout, JSON decoding, error mapping and
 * optional short-lived GET cache to avoid redundant fetches across views.
 */
export async function apiRequest(
  path,
  {
    method = "GET",
    body,
    timeoutMs = 115000,
    cacheTtlMs = 0,
    onAuthError,
  } = {},
) {
  const isGet = method === "GET";
  if (isGet && cacheTtlMs > 0) {
    const cached = responseCache.get(path);
    if (cached && Date.now() - cached.at < cacheTtlMs) {
      return cached.data;
    }
  }
  const response = await fetch(path, {
    method,
    cache: "no-store",
    ...(body !== undefined
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (
      data?.code === "AUTH_REQUIRED" ||
      data?.code === "FORBIDDEN" ||
      data?.code === "DB_REQUIRED"
    ) {
      onAuthError?.(data, response.status, path);
    }
    throw buildError(data, "Yêu cầu không thành công. Hãy thử lại.");
  }
  if (isGet && cacheTtlMs > 0) {
    responseCache.set(path, { data, at: Date.now() });
  }
  return data;
}

export const apiGet = (path, options = {}) =>
  apiRequest(path, { ...options, method: "GET" });

export const apiPost = (path, body = {}, options = {}) =>
  apiRequest(path, { ...options, method: "POST", body });

export function invalidateApiCache(prefix = "") {
  if (!prefix) {
    responseCache.clear();
    return;
  }
  for (const key of responseCache.keys()) {
    if (key.startsWith(prefix)) responseCache.delete(key);
  }
}
