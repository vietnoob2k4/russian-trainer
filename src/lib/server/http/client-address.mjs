/**
 * Extracts the client IP appended by trusted reverse proxies at the end of
 * `X-Forwarded-For`, ignoring client-supplied leftmost entries.
 */
export function clientAddress(request, env = process.env) {
  const hops = Math.max(1, Number(env.TRUSTED_PROXY_HOPS || 1) || 1);
  const chain = (request.headers.get("x-forwarded-for") || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return (
    chain.at(-hops)?.slice(0, 64) ||
    request.headers.get("x-real-ip")?.trim().slice(0, 64) ||
    "local"
  );
}
