const to64 = (bytes) => {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
};
const from64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
async function key(env) {
  if (!env.EXAM_SECRET) {
    throw Object.assign(new Error("Chưa cấu hình EXAM_SECRET."), {
      status: 503,
    });
  }
  return crypto.subtle.importKey(
    "raw",
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(env.EXAM_SECRET),
    ),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
}
export async function seal(data, env) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key(env),
    new TextEncoder().encode(JSON.stringify(data)),
  );
  return to64(iv) + "." + to64(new Uint8Array(enc));
}
export async function unseal(token, env) {
  try {
    const [iv, data] = token.split(".");
    const raw = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: from64(iv) },
      await key(env),
      from64(data),
    );
    const exam = JSON.parse(new TextDecoder().decode(raw));
    if (exam.expires < Date.now()) throw 0;
    return exam;
  } catch {
    throw Object.assign(
      new Error("Bài tập đã hết hạn hoặc không hợp lệ. Hãy tạo bài mới."),
      { status: 400, code: "EXAM_EXPIRED" },
    );
  }
}
