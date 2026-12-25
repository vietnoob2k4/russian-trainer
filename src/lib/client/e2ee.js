"use client";

const DB_NAME = "russo-e2ee";
const STORE_NAME = "keys";
const FALLBACK_PREFIX = "russo.e2ee.";
const enc = new TextEncoder();
const dec = new TextDecoder();

const toB64Url = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++)
    binary += String.fromCharCode(bytes[i]);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
};

const fromB64Url = (str) => {
  const norm = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = norm.length % 4 ? "=".repeat(4 - (norm.length % 4)) : "";
  const binary = atob(norm + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

const toHex = (buffer) =>
  Array.from(new Uint8Array(buffer), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");

function openKeyDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("no-indexeddb"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readRecord(key) {
  try {
    const db = await openKeyDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(FALLBACK_PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
}

async function writeRecord(key, value) {
  try {
    const db = await openKeyDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const req = tx.objectStore(STORE_NAME).put(value, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      localStorage.setItem(FALLBACK_PREFIX + key, JSON.stringify(value));
    } catch {
      /* Ignore storage quota errors. */
    }
  }
}

const canonicalPub = (jwk) =>
  JSON.stringify({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y });

export async function publicKeyId(publicJwk) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    enc.encode(canonicalPub(publicJwk)),
  );
  return toHex(digest).slice(0, 16);
}

/**
 * Loads or generates this device's ECDH P-256 key pair for `userId`.
 * Only the public JWK is ever sent to the server; the private JWK stays on this device.
 */
export async function getOrCreateIdentity(userId) {
  if (!globalThis.crypto?.subtle) {
    throw new Error(
      "Trình duyệt không hỗ trợ Web Crypto API (cần HTTPS hoặc localhost).",
    );
  }
  const slot = `id:${userId}`;
  let stored = await readRecord(slot);
  if (!stored?.publicJwk || !stored?.privateJwk) {
    const pair = await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveBits"],
    );
    const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
    const privateJwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
    const cleanPub = {
      kty: publicJwk.kty,
      crv: publicJwk.crv,
      x: publicJwk.x,
      y: publicJwk.y,
    };
    stored = {
      publicJwk: cleanPub,
      privateJwk,
      keyId: await publicKeyId(cleanPub),
    };
    await writeRecord(slot, stored);
  }
  const privateKey = await crypto.subtle.importKey(
    "jwk",
    stored.privateJwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    ["deriveBits"],
  );
  return {
    keyId: stored.keyId,
    publicJwk: stored.publicJwk,
    privateKey,
  };
}

/** Derives a shared AES-256-GCM key bound to one 1-1 conversation. */
export async function deriveConversationKey(
  privateKey,
  peerPublicJwk,
  conversationSalt,
) {
  const peerKey = await crypto.subtle.importKey(
    "jwk",
    {
      kty: peerPublicJwk.kty,
      crv: peerPublicJwk.crv,
      x: peerPublicJwk.x,
      y: peerPublicJwk.y,
    },
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  const sharedBits = await crypto.subtle.deriveBits(
    { name: "ECDH", public: peerKey },
    privateKey,
    256,
  );
  const hkdfKey = await crypto.subtle.importKey(
    "raw",
    sharedBits,
    "HKDF",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: enc.encode(conversationSalt),
      info: enc.encode("russo-e2ee-v1"),
    },
    hkdfKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** 60-digit safety number computed deterministically from both public keys. */
export async function safetyFingerprint(pubA, pubB) {
  const sorted = [canonicalPub(pubA), canonicalPub(pubB)].sort().join("|");
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", enc.encode(sorted)),
  );
  const groups = [];
  for (let i = 0; i < 12; i++) {
    const n = ((digest[i * 2] << 8) | digest[i * 2 + 1]) % 100000;
    groups.push(String(n).padStart(5, "0"));
  }
  return groups.join(" ");
}

export async function encryptE2eeText(sharedKey, text, fromKeyId, toKeyId) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    sharedKey,
    enc.encode(text),
  );
  return {
    v: 1,
    iv: toB64Url(iv),
    ct: toB64Url(ct),
    fromKeyId,
    toKeyId,
  };
}

export async function decryptE2eeText(sharedKey, e2ee) {
  if (!sharedKey || !e2ee?.iv || !e2ee?.ct) return null;
  try {
    const raw = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64Url(e2ee.iv) },
      sharedKey,
      fromB64Url(e2ee.ct),
    );
    return dec.decode(raw);
  } catch {
    return null;
  }
}

const BACKUP_ITERATIONS = 120000;

async function deriveBackupKey(pin, saltBytes) {
  const base = await crypto.subtle.importKey(
    "raw",
    enc.encode(String(pin)),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: saltBytes,
      iterations: BACKUP_ITERATIONS,
      hash: "SHA-256",
    },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/**
 * Encrypts this device's E2EE identity key pair with a user PIN (PBKDF2 120k +
 * AES-256-GCM) so it can be backed up safely on the server without exposing the
 * private key or PIN.
 */
export async function encryptIdentityBackup(userId, pin) {
  const cleanPin = String(pin || "").trim();
  if (!/^\d{6,12}$/.test(cleanPin)) {
    throw new Error("Mã PIN cần từ 6 đến 12 chữ số.");
  }
  const slot = `id:${userId}`;
  const stored = await readRecord(slot);
  if (!stored?.publicJwk || !stored?.privateJwk) {
    throw new Error("Chưa có khóa E2EE trên thiết bị này để sao lưu.");
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveBackupKey(cleanPin, salt);
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    enc.encode(JSON.stringify(stored)),
  );
  return {
    v: 1,
    salt: toB64Url(salt),
    iv: toB64Url(iv),
    ct: toB64Url(ct),
  };
}

/** Restores the E2EE identity from an encrypted backup blob using the user PIN. */
export async function decryptIdentityBackup(userId, backup, pin) {
  const cleanPin = String(pin || "").trim();
  if (!/^\d{6,12}$/.test(cleanPin)) {
    throw new Error("Mã PIN cần từ 6 đến 12 chữ số.");
  }
  if (!backup?.salt || !backup?.iv || !backup?.ct) {
    throw new Error("Chưa có bản sao lưu khóa E2EE.");
  }
  try {
    const key = await deriveBackupKey(cleanPin, fromB64Url(backup.salt));
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64Url(backup.iv) },
      key,
      fromB64Url(backup.ct),
    );
    const parsed = JSON.parse(dec.decode(plain));
    if (!parsed?.publicJwk || !parsed?.privateJwk || !parsed?.keyId) {
      throw new Error("invalid");
    }
    await writeRecord(`id:${userId}`, parsed);
    return parsed;
  } catch {
    throw new Error("Mã PIN không đúng hoặc bản sao lưu bị hỏng.");
  }
}
