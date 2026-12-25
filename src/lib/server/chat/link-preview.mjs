import { lookup } from "node:dns/promises";
import net from "node:net";

const MAX_BYTES = 128 * 1024;
const TIMEOUT_MS = 3000;
const MAX_CACHE = 200;
const cache = new Map();

export function isPrivateIp(rawIp) {
  const ip = String(rawIp || "").replace(/^\[|\]$/g, "");
  const kind = net.isIP(ip);
  if (kind === 4) {
    const parts = ip.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (kind === 6) {
    const low = ip.toLowerCase();
    if (low === "::" || low === "::1") return true;
    if (low.startsWith("fc") || low.startsWith("fd")) return true;
    if (low.startsWith("fe8") || low.startsWith("fe9")) return true;
    if (low.startsWith("fea") || low.startsWith("feb")) return true;
    if (low.startsWith("::ffff:")) {
      return isPrivateIp(low.slice("::ffff:".length));
    }
    return false;
  }
  return true;
}

export function isBlockedHostname(hostname) {
  const host = String(hostname || "")
    .toLowerCase()
    .replace(/\.$/, "");
  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal"
  ) {
    return true;
  }
  if (net.isIP(host.replace(/^\[|\]$/g, ""))) {
    return isPrivateIp(host);
  }
  return false;
}

function decodeEntities(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function extractMeta(html, attr) {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${attr}["'][^>]+content=["']([^"']{1,400})["']`,
    "i",
  );
  const alt = new RegExp(
    `<meta[^>]+content=["']([^"']{1,400})["'][^>]+(?:property|name)=["']${attr}["']`,
    "i",
  );
  const m = html.match(re) || html.match(alt);
  return m ? decodeEntities(m[1]) : "";
}

export function parseLinkHtml(html, url) {
  const titleMatch = html.match(/<title[^>]*>([^<]{1,200})<\/title>/i);
  const title =
    extractMeta(html, "og:title") ||
    (titleMatch ? decodeEntities(titleMatch[1]) : "");
  const description =
    extractMeta(html, "og:description") || extractMeta(html, "description");
  let image = extractMeta(html, "og:image");
  if (image) {
    try {
      const imgUrl = new URL(image, url);
      image =
        imgUrl.protocol === "https:" || imgUrl.protocol === "http:"
          ? imgUrl.href
          : "";
    } catch {
      image = "";
    }
  }
  const host = new URL(url).hostname;
  return {
    url,
    host,
    title: title.slice(0, 140),
    description: description.slice(0, 220),
    image: image.slice(0, 500),
  };
}

export async function validateSafeUrl(rawUrl, resolver = lookup) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || "").trim());
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(parsed.protocol)) return null;
  if (parsed.username || parsed.password) return null;
  if (isBlockedHostname(parsed.hostname)) return null;
  if (!net.isIP(parsed.hostname.replace(/^\[|\]$/g, ""))) {
    try {
      const records = await resolver(parsed.hostname, { all: true });
      if (!records?.length) return null;
      if (records.some((r) => isPrivateIp(r.address))) return null;
    } catch {
      return null;
    }
  }
  return parsed.href;
}

export async function fetchLinkPreview(
  rawUrl,
  { fetchImpl = fetch, resolver = lookup } = {},
) {
  const safe = await validateSafeUrl(rawUrl, resolver);
  if (!safe) return null;
  const cached = cache.get(safe);
  if (cached) {
    cache.delete(safe);
    cache.set(safe, cached);
    return cached;
  }
  let current = safe;
  for (let hop = 0; hop < 3; hop += 1) {
    const res = await fetchImpl(current, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "User-Agent": "RussoLinkPreview/1.0",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      if (!loc) return null;
      const next = await validateSafeUrl(new URL(loc, current).href, resolver);
      if (!next) return null;
      current = next;
      continue;
    }
    if (!res.ok) return null;
    const type = res.headers.get("content-type") || "";
    if (!/text\/html/i.test(type)) return null;
    const reader = res.body?.getReader?.();
    let total = 0;
    const chunks = [];
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        chunks.push(value);
        if (total >= MAX_BYTES) {
          await reader.cancel().catch(() => {});
          break;
        }
      }
    } else {
      const text = await res.text();
      chunks.push(Buffer.from(text.slice(0, MAX_BYTES)));
    }
    const html = Buffer.concat(chunks.map((c) => Buffer.from(c)))
      .subarray(0, MAX_BYTES)
      .toString("utf-8");
    const preview = parseLinkHtml(html, current);
    if (!preview.title && !preview.description) return null;
    cache.set(safe, preview);
    if (cache.size > MAX_CACHE) {
      cache.delete(cache.keys().next().value);
    }
    return preview;
  }
  return null;
}
