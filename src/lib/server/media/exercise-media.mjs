import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { sceneSvg } from "./illustrations.mjs";

const TTS_VENV_PYTHON = path.join(
  os.homedir(),
  ".local/share/russian-trainer-tts/bin/python3",
);
const PYTHON_BIN = existsSync(TTS_VENV_PYTHON) ? TTS_VENV_PYTHON : "python3";

const hash = (text) => createHash("sha256").update(text).digest("hex");
const inFlight = new Map();
const sampleAssets = new Map();
export const memoryAssetStore = {
  getAsset: async (id) => sampleAssets.get(id),
  saveAsset: async (asset) => {
    sampleAssets.set(asset._id, asset);
  },
};
const exposed = (message) =>
  Object.assign(new Error(message), { expose: true });

export function synthesizeRussian(text) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      PYTHON_BIN,
      [path.join(process.cwd(), "scripts/synthesize.py")],
      { stdio: ["pipe", "pipe", "pipe"] },
    );
    const chunks = [];
    let size = 0;
    const timer = setTimeout(() => child.kill(), 20000);
    child.stdout.on("data", (chunk) => {
      size += chunk.length;
      if (size > 6000000) child.kill();
      else chunks.push(chunk);
    });
    child.stderr.resume();
    child.on("error", () => {
      clearTimeout(timer);
      reject(
        exposed(
          "Máy chủ chưa có Python3 và giọng Nga eSpeak NG để tạo bản nghe.",
        ),
      );
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code !== 0 || !size)
        reject(
          exposed(
            "Không tạo được bản nghe tiếng Nga. Kiểm tra giọng đọc trên máy chủ.",
          ),
        );
      else resolve(Buffer.concat(chunks));
    });
    child.stdin.on("error", () => {});
    child.stdin.end(text);
  });
}
async function ensureAsset(store, id, mime, provider, generate) {
  const exists = store.hasAsset
    ? await store.hasAsset(id)
    : !!(await store.getAsset(id));
  if (exists) return id;
  if (!inFlight.has(id))
    inFlight.set(
      id,
      Promise.resolve()
        .then(generate)
        .finally(() => inFlight.delete(id)),
    );
  const data = await inFlight.get(id);
  await store.saveAsset({
    _id: id,
    mime,
    provider,
    data: Buffer.from(data).toString("base64"),
  });
  return id;
}
export async function prepareQuestionMedia(
  items,
  store,
  { synthesize = synthesizeRussian } = {},
) {
  return Promise.all(
    items.map(async (item) => {
      const q = { ...item };
      await Promise.all([
        q.imageScene
          ? ensureAsset(
              store,
              "image-" + hash(sceneSvg(q.imageScene)),
              "image/svg+xml",
              "russo-vector-v1",
              () => Buffer.from(sceneSvg(q.imageScene)),
            ).then((id) => {
              q.imageId = id;
            })
          : null,
        q.audioText
          ? ensureAsset(
              store,
              "audio-" + hash("tts-ru-v2:" + q.audioText),
              "audio/wav",
              "edge-tts-ru",
              () => synthesize(q.audioText),
            ).then((id) => {
              q.audioId = id;
            })
          : null,
      ]);
      return q;
    }),
  );
}
export async function transcribeRecording(env, audio, mime) {
  if (!env.OPENAI_API_KEY)
    throw exposed(
      "Chưa có API AI để chuyển bản ghi thành văn bản. Bạn vẫn có thể lưu và nghe lại bản ghi.",
    );
  const form = new FormData();
  const extension =
    mime === "audio/mp4"
      ? "m4a"
      : mime === "audio/ogg"
        ? "ogg"
        : mime === "audio/wav"
          ? "wav"
          : "webm";
  form.append(
    "file",
    new Blob([Buffer.from(audio, "base64")], { type: mime }),
    "speech." + extension,
  );
  form.append("model", env.OPENAI_TRANSCRIBE_MODEL || "gpt-transcribe");
  const response = await fetch(
    "https://api.openai.com/v1/audio/transcriptions",
    {
      method: "POST",
      headers: { Authorization: "Bearer " + env.OPENAI_API_KEY },
      body: form,
      signal: AbortSignal.timeout(90000),
    },
  );
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    if (
      detail.error?.code === "insufficient_quota" ||
      detail.error?.type === "insufficient_quota"
    )
      throw exposed(
        "API đã hết credit. Bản ghi đã lưu; bạn có thể nghe lại và tự nhập lời nói để tiếp tục.",
      );
    throw exposed(
      "Không chuyển được giọng nói thành văn bản. Bản ghi đã lưu; hãy thử lại hoặc tự nhập lời nói.",
    );
  }
  const data = await response.json();
  if (
    typeof data.text !== "string" ||
    !data.text.trim() ||
    data.text.length > 5000
  )
    throw new Error(
      "Không nhận được bản chép lời hợp lệ. Hãy kiểm tra bản ghi hoặc tự nhập lời nói.",
    );
  return data.text.trim();
}
