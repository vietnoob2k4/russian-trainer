const isLoopback = (hostname) =>
  hostname === "localhost" ||
  hostname === "[::1]" ||
  hostname.startsWith("127.");

export function hasSameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const url = new URL(request.url);
  const host = request.headers.get("host");
  if (!host) return origin === url.origin;

  try {
    const publicUrl = new URL(`${url.protocol}//${host}`);
    if (
      publicUrl.username ||
      publicUrl.password ||
      publicUrl.pathname !== "/" ||
      publicUrl.search ||
      publicUrl.hash
    )
      return false;
    // NextURL normalizes loopback addresses to localhost. Host retains the
    // actual authority requested by the browser; require that exact Origin.
    // Only permit this normalization on the same protocol and port.
    if (
      publicUrl.origin === url.origin ||
      (isLoopback(url.hostname) &&
        isLoopback(publicUrl.hostname) &&
        publicUrl.port === url.port)
    ) {
      return origin === publicUrl.origin;
    }
    return false;
  } catch {
    return false;
  }
}
