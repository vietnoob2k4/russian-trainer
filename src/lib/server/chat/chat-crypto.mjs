import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

const PREFIX = "enc1:";
const IV_BYTES = 12;

function deriveKey(rawSecret) {
  if (typeof rawSecret !== "string" || !rawSecret.trim()) return null;
  const trimmed = rawSecret.trim();
  if (/^[0-9a-f]{64}$/i.test(trimmed)) return Buffer.from(trimmed, "hex");
  return createHash("sha256").update(trimmed).digest();
}

/**
 * Server-side encryption at rest for normal cloud chats (Telegram Cloud Chat model).
 * Plaintext messages created before `CHAT_ENCRYPTION_KEY` was configured continue to
 * read cleanly. When no key is configured, operates as a transparent passthrough.
 */
export function createChatCrypto(rawSecret) {
  const key = deriveKey(rawSecret);
  if (!key) {
    return {
      enabled: false,
      isEncrypted: (text) =>
        typeof text === "string" && text.startsWith(PREFIX),
      encrypt: (text) => text,
      decrypt: (text) => text,
    };
  }

  return {
    enabled: true,
    isEncrypted: (text) => typeof text === "string" && text.startsWith(PREFIX),
    encrypt(text) {
      if (typeof text !== "string" || !text || text.startsWith(PREFIX)) {
        return text;
      }
      const iv = randomBytes(IV_BYTES);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      const encrypted = Buffer.concat([
        cipher.update(text, "utf8"),
        cipher.final(),
      ]);
      const tag = cipher.getAuthTag();
      return `${PREFIX}${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
    },
    decrypt(text) {
      if (typeof text !== "string" || !text.startsWith(PREFIX)) return text;
      try {
        const payload = text.slice(PREFIX.length);
        const [ivB64, tagB64, ctB64] = payload.split(".");
        if (!ivB64 || !tagB64 || ctB64 === undefined) return text;
        const iv = Buffer.from(ivB64, "base64url");
        const tag = Buffer.from(tagB64, "base64url");
        const ct = Buffer.from(ctB64, "base64url");
        const decipher = createDecipheriv("aes-256-gcm", key, iv);
        decipher.setAuthTag(tag);
        return Buffer.concat([decipher.update(ct), decipher.final()]).toString(
          "utf8",
        );
      } catch {
        return "[Không giải mã được tin nhắn]";
      }
    },
  };
}
