import { MAX_POST_FILE_BYTES } from "../shared/social.js";
import { pick } from "../shared/i18n.js";
import { prepareFile, uploadFile } from "./chat-media.js";

// Enough for a feed; the room for everyone's pictures is small.
const MAX_SIDE = 1600;
const URL_PATH = "/api/social/upload";

/**
 * Chosen files as `{ key, name, kind, url, ready }`: a preview, and a promise
 * of what is uploaded. What is neither picture nor video, or a video that is
 * too large, is left out and named in `refused`.
 */
export function chooseFiles(files, lang) {
  const refused = [];
  const chosen = [...files].flatMap((file) => {
    const [kind] = file.type.split("/");
    // Photos get smaller on their way, videos do not.
    const isTooLarge = kind === "video" && file.size > MAX_POST_FILE_BYTES;
    if (!["image", "video"].includes(kind) || isTooLarge) {
      refused.push(file.name);
      return [];
    }
    return {
      key: `${file.name}-${file.size}-${Math.random()}`,
      name: file.name,
      kind,
      url: URL.createObjectURL(file),
      ready: prepareFile(file, { maxSide: MAX_SIDE }),
    };
  });
  const megabytes = MAX_POST_FILE_BYTES / 1024 / 1024;
  return {
    chosen,
    refused:
      refused.length &&
      pick(
        lang,
        `Chỉ đăng được ảnh, và video tối đa ${megabytes} MB: ${refused.join(", ")}`,
        `Можно добавить фото и видео до ${megabytes} МБ: ${refused.join(", ")}`,
      ),
  };
}

export const releaseFile = (file) => URL.revokeObjectURL(file.url);

/** Uploads chosen files; `onProgress` gets the share of all that arrived. */
export async function uploadAll(files, { lang, onProgress }) {
  for (const [i, file] of files.entries())
    // Already there from an attempt that failed later on.
    file.id ||= (
      await uploadFile(await file.ready, {
        lang,
        url: URL_PATH,
        maxBytes: MAX_POST_FILE_BYTES,
        onProgress: (share) => onProgress?.((i + share) / files.length),
      })
    ).id;
  return files.map((file) => file.id);
}
