const isLoopback = (hostname) =>
  hostname === "localhost" ||
  hostname === "[::1]" ||
  hostname.startsWith("127.");

/** A Fetch request with the public URL and headers of a Socket.IO handshake. */
export function handshakeRequest({ headers, url, socket }) {
  const forwarded = headers["x-forwarded-proto"]?.split(",")[0].trim();
  const protocol = forwarded || (socket?.encrypted ? "https" : "http");
  const kept = ["origin", "host", "cookie"].filter((name) => headers[name]);
  return new Request(new URL(url, `${protocol}://${headers.host}`), {
    headers: Object.fromEntries(kept.map((name) => [name, headers[name]])),
  });
}

/** The origin the visitor sees; Next.js turns `request.url` into localhost. */
export function publicOrigin(request, env = process.env) {
  const url = new URL(request.url);
  const host = request.headers.get("host") || url.host;
  const external = env.RENDER_EXTERNAL_URL || env.PUBLIC_ORIGIN;
  if (URL.canParse(external)) {
    const configured = new URL(external);
    if (host === configured.host) return configured.origin;
  }
  return `${url.protocol}//${host}`;
}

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
