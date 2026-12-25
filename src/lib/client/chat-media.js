import { MAX_FILE_BYTES } from "../shared/chat.js";
import { pick } from "../shared/i18n.js";

const MAX_SIDE = 2560;
const UPLOAD_URL = "/api/chat/upload";
const DETAILS_WAIT_MS = 4000;

const within = (promise, ms) =>
  Promise.race([
    promise,
    new Promise((resolve) => setTimeout(resolve, ms, {})),
  ]);

/**
 * Draws a photo again, no larger than a screen can show. That also leaves out
 * what cameras write into their files, such as where the photo was taken.
 */
async function redraw(file, maxSide) {
  const bitmap = await createImageBitmap(file);
  const { width, height } = bitmap;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const size = { width: canvas.width, height: canvas.height };
  // Drawing would stop an animation.
  if (file.type === "image/gif") return { blob: file, details: size };
  const context = canvas.getContext("2d");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type) =>
    new Promise((resolve) => canvas.toBlob(resolve, type, 0.86));
  let blob = await encode("image/webp");
  if (blob?.type !== "image/webp") {
    // Not every browser writes WebP; JPEG has no transparency.
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    blob = await encode("image/jpeg");
  }
  const name = file.name.replace(/\.[^.]*$/, "");
  return {
    blob,
    name: `${name}.${blob.type === "image/webp" ? "webp" : "jpg"}`,
    details: size,
  };
}

/** Size and length of a video or sound, as far as the browser knows it. */
function detailsOf(file, tag) {
  const element = document.createElement(tag);
  const url = URL.createObjectURL(file);
  const loaded = new Promise((resolve) => {
    element.onloadedmetadata = () =>
      resolve({
        width: element.videoWidth,
        height: element.videoHeight,
        seconds: element.duration,
      });
    element.onerror = () => resolve({});
  });
  element.preload = "metadata";
  element.src = url;
  return within(loaded, DETAILS_WAIT_MS).finally(() =>
    URL.revokeObjectURL(url),
  );
}

/** Makes a chosen file ready for `uploadFile`. */
export async function prepareFile(file, { maxSide = MAX_SIDE } = {}) {
  const plain = { blob: file, name: file.name, details: {} };
  const [kind] = file.type.split("/");
  try {
    if (kind === "image") return { ...plain, ...(await redraw(file, maxSide)) };
    if (kind === "video" || kind === "audio")
      return { ...plain, details: await detailsOf(file, kind) };
  } catch {
    // Something this browser cannot show is still a file to send.
  }
  return plain;
}

/** Sends one prepared file; `onProgress` gets the share that has arrived. */
export function uploadFile(
  { blob, name, details },
  { lang, onProgress, signal, url = UPLOAD_URL, maxBytes = MAX_FILE_BYTES },
) {
  return new Promise((resolve, reject) => {
    const fail = (message) =>
      reject(
        new Error(
          message ||
            pick(
              lang,
              "Không tải tệp lên được. Hãy thử lại.",
              "Не удалось загрузить файл. Попробуйте ещё раз.",
            ),
        ),
      );
    if (blob.size > maxBytes)
      return fail(
        pick(
          lang,
          `“${name}” quá lớn. Mỗi tệp tối đa ${maxBytes / 1024 / 1024} MB.`,
          `«${name}» слишком большой. Не больше ${maxBytes / 1024 / 1024} МБ.`,
        ),
      );
    const request = new XMLHttpRequest();
    const query = new URLSearchParams({ name, type: blob.type });
    for (const [key, value] of Object.entries(details))
      if (value) query.set(key, value);
    request.open("POST", `${url}?${query}`);
    request.responseType = "json";
    request.upload.onprogress = (e) => onProgress?.(e.loaded / e.total);
    request.onload = () =>
      request.status === 200
        ? resolve(request.response.file)
        : fail(request.response?.error);
    request.onerror = () => fail();
    request.onabort = () => fail();
    signal?.addEventListener("abort", () => request.abort());
    request.send(blob);
  });
}

const signedQueries = { chat: new Map(), social: new Map() };

export function registerFileQueries(scope, queries) {
  const store = signedQueries[scope];
  if (!store || !queries || typeof queries !== "object") return;
  for (const [id, q] of Object.entries(queries)) {
    if (typeof q === "string" && q.startsWith("?")) store.set(id, q);
  }
  if (store.size > 2000) {
    const first = store.keys().next().value;
    if (first !== undefined) store.delete(first);
  }
}

export const fileUrl = (id) =>
  `/api/chat/files/${id}${signedQueries.chat.get(id) || ""}`;
export const downloadUrl = (id) => {
  const q = signedQueries.chat.get(id);
  return q
    ? `/api/chat/files/${id}${q}&download`
    : `/api/chat/files/${id}?download`;
};
/** A picture or video of the community, which has files of its own. */
export const postFileUrl = (id) =>
  `/api/social/files/${id}${signedQueries.social.get(id) || ""}`;

/** Why the microphone or camera could not be used. */
export function deviceError(error, lang) {
  if (!navigator.mediaDevices)
    return pick(
      lang,
      "Trình duyệt chỉ cho dùng micro và camera khi trang mở bằng HTTPS.",
      "Микрофон и камера доступны только на странице с HTTPS.",
    );
  if (error?.name === "NotAllowedError")
    return pick(
      lang,
      "Trang chưa được phép dùng micro hoặc camera. Hãy cho phép trong cài đặt trình duyệt.",
      "Нет доступа к микрофону или камере. Разрешите его в настройках браузера.",
    );
  if (error?.name === "NotFoundError")
    return pick(
      lang,
      "Không tìm thấy micro hoặc camera trên máy này.",
      "Микрофон или камера не найдены.",
    );
  return pick(
    lang,
    "Không mở được micro hoặc camera. Có thể ứng dụng khác đang dùng.",
    "Не удалось включить микрофон или камеру. Возможно, их использует другое приложение.",
  );
}

/** Reduces measured loudness to `count` digits, the largest being 9. */
export function peaksOf(levels, count = 40) {
  const size = Math.max(1, levels.length / count);
  const bars = Array.from({ length: Math.min(count, levels.length) }, (_, i) =>
    Math.max(...levels.slice(Math.floor(i * size), Math.ceil((i + 1) * size))),
  );
  const loudest = Math.max(...bars, 0.01);
  return bars.map((bar) => Math.round((bar / loudest) * 9)).join("");
}
