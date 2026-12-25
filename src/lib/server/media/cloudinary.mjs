import { createHash } from "node:crypto";
import { fail } from "../http/errors.mjs";

const MAX_AVATAR_BYTES = 1024 * 1024;
const DATA_URL_RE =
  /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/;

export function parseCloudinaryConfig(env = process.env) {
  const rawUrl =
    typeof env.CLOUDINARY_URL === "string" ? env.CLOUDINARY_URL.trim() : "";
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === "cloudinary:") {
        const cloudName = parsed.hostname;
        const apiKey = decodeURIComponent(parsed.username);
        const apiSecret = decodeURIComponent(parsed.password);
        if (cloudName && apiKey && apiSecret) {
          return {
            cloudName,
            apiKey,
            apiSecret,
            folder:
              String(env.CLOUDINARY_UPLOAD_FOLDER || "russo-avatars").trim() ||
              "russo-avatars",
          };
        }
      }
    } catch {
      /* Ignore malformed CLOUDINARY_URL and check split variables. */
    }
  }
  const cloudName = String(env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = String(env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = String(env.CLOUDINARY_API_SECRET || "").trim();
  if (!cloudName || !apiKey || !apiSecret) return null;
  return {
    cloudName,
    apiKey,
    apiSecret,
    folder:
      String(env.CLOUDINARY_UPLOAD_FOLDER || "russo-avatars").trim() ||
      "russo-avatars",
  };
}

export function signCloudinaryParams(params, apiSecret) {
  const payload = Object.entries(params)
    .filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  return createHash("sha1").update(`${payload}${apiSecret}`).digest("hex");
}

function hasValidMagicBytes(buffer, mime) {
  if (buffer.length < 12) return false;
  if (mime === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mime === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mime === "image/gif") {
    const head = buffer.subarray(0, 6).toString("ascii");
    return head === "GIF87a" || head === "GIF89a";
  }
  if (mime === "image/webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export function decodeAvatarImage(dataUrl) {
  if (typeof dataUrl !== "string") {
    throw fail("Ảnh đại diện không hợp lệ.", 400);
  }
  const match = DATA_URL_RE.exec(dataUrl.trim());
  if (!match) {
    throw fail("Chỉ hỗ trợ ảnh PNG, JPG, WebP hoặc GIF.", 400);
  }
  const mime = match[1];
  const buffer = Buffer.from(match[2], "base64");
  if (!buffer.length || buffer.length > MAX_AVATAR_BYTES) {
    throw fail("Ảnh đại diện tối đa 1 MB.", 400);
  }
  if (!hasValidMagicBytes(buffer, mime)) {
    throw fail("Tệp ảnh không đúng định dạng.", 400);
  }
  return { mime, buffer };
}

export async function uploadAvatarToCloudinary({
  buffer,
  mime,
  userId,
  env = process.env,
  fetchImpl = fetch,
  now = Date.now,
}) {
  const cfg = parseCloudinaryConfig(env);
  if (!cfg) {
    throw fail(
      "Chưa cấu hình Cloudinary (cần CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET hoặc CLOUDINARY_URL trong .env.local).",
      503,
    );
  }

  const timestamp = Math.floor(now() / 1000);
  const publicId = avatarPublicIdFor(userId, { folder: "" });
  const signParams = {
    folder: cfg.folder,
    invalidate: "true",
    overwrite: "true",
    public_id: publicId,
    timestamp,
  };
  const signature = signCloudinaryParams(signParams, cfg.apiSecret);

  const form = new FormData();
  const ext = mime === "image/jpeg" ? "jpg" : mime.split("/")[1] || "png";
  form.append("file", new Blob([buffer], { type: mime }), `${publicId}.${ext}`);
  form.append("api_key", cfg.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("signature", signature);
  form.append("folder", cfg.folder);
  form.append("public_id", publicId);
  form.append("overwrite", "true");
  form.append("invalidate", "true");

  let response;
  try {
    response = await fetchImpl(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`,
      { method: "POST", body: form, signal: AbortSignal.timeout(10000) },
    );
  } catch {
    throw fail("Không kết nối được tới Cloudinary để tải ảnh lên.", 502);
  }

  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.secure_url) {
    throw fail(
      "Cloudinary từ chối tải ảnh đại diện lên.",
      response.status >= 500 ? 502 : 400,
    );
  }
  return {
    url: data.secure_url,
    publicId: data.public_id || `${cfg.folder}/${publicId}`,
  };
}

export function avatarPublicIdFor(userId, cfg) {
  const safeId = String(userId || "user")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 60);
  const id = `avatar_${safeId}`;
  return cfg?.folder ? `${cfg.folder}/${id}` : id;
}

export async function deleteCloudinaryAvatar({
  userId,
  publicId,
  env = process.env,
  fetchImpl = fetch,
  now = Date.now,
}) {
  const cfg = parseCloudinaryConfig(env);
  const resolvedId = userId ? avatarPublicIdFor(userId, cfg) : publicId;
  if (!cfg || !resolvedId) return;
  const timestamp = Math.floor(now() / 1000);
  const signature = signCloudinaryParams(
    { invalidate: "true", public_id: resolvedId, timestamp },
    cfg.apiSecret,
  );
  const form = new FormData();
  form.append("public_id", resolvedId);
  form.append("invalidate", "true");
  form.append("api_key", cfg.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("signature", signature);
  await fetchImpl(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/destroy`,
    { method: "POST", body: form, signal: AbortSignal.timeout(10000) },
  ).catch(() => {});
}
