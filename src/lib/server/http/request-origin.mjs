const isLoopback = (hostname) =>
  hostname === "localhost" ||
  hostname === "[::1]" ||
  hostname.startsWith("127.");

export function hasSameOrigin(request, env = process.env) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const url = new URL(request.url);
  const host = request.headers.get("host");
  if (!host) return origin === url.origin;

  const external = env.RENDER_EXTERNAL_URL || env.PUBLIC_ORIGIN;
  if (external) {
    try {
      const configured = new URL(external);
      if (host === configured.host && origin === configured.origin) {
        return true;
      }
    } catch {
      // Ignore invalid external URL configuration and fall back to strict check.
    }
  }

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
