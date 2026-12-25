import {
  MAX_POST_FILE_BYTES,
  MAX_POST_FILES,
  STORY_MS,
} from "../../shared/social.js";
import {
  createChatFiles,
  hasValidFileSignature,
  receiveFileDetails,
  sendFile,
  withUploadSlot,
} from "../chat/chat-files.mjs";
import { fail, listOf } from "../http/input.mjs";
import { canSeeStory, limit, openPost, openViewer } from "./social-context.mjs";

export const DEFAULT_STORAGE_MB = 100;

/**
 * Pictures and videos of the community. One person gets a quarter of the room
 * at most, so that nobody alone can fill it for everyone.
 */
export const createSocialFiles = (
  db,
  { now, maxBytes = DEFAULT_STORAGE_MB * 1024 * 1024 } = {},
) =>
  createChatFiles(db, {
    now,
    name: "social",
    maxBytes,
    maxPerOwner: maxBytes / 4,
    fullText: "Kho ảnh của Cộng đồng đã đầy. Hãy báo người quản lý.",
  });

export async function uploadPicture(ctx, request) {
  limit(ctx, "upload", "Bạn tải tệp lên quá nhanh.");
  const details = receiveFileDetails(request);
  const { files } = ctx.connection.social;
  return withUploadSlot(ctx.user.id, async () => ({
    file: await files.saveStream(ctx.user.id, request.body, details, {
      maxFileBytes: MAX_POST_FILE_BYTES,
      acceptSniff: (sniffed) => ["image", "video"].includes(sniffed.kind),
    }),
  }));
}

export function fileIdsOf(value, max = MAX_POST_FILES) {
  const ids = listOf(value ?? [], (id) => id, {
    min: 0,
    max,
    message: `Chỉ đính kèm được tối đa ${max} ảnh hoặc video.`,
  });
  if (!ids.every((id) => typeof id === "string" && /^[0-9a-f]{32}$/.test(id)))
    throw fail("Tệp đính kèm không hợp lệ.");
  return ids;
}

/**
 * Runs `save` with uploads of the user that now belong to `kind` and `id`, and
 * gives them back if it fails.
 */
export async function withFiles(ctx, ids, { kind, id }, save) {
  if (!ids.length) return save(undefined);
  const { files } = ctx.connection.social;
  const found = await files.pending(ids, ctx.user.id);
  await files.attach(
    ids,
    { kind, messageId: id },
    kind === "story" ? new Date(ctx.now() + STORY_MS) : null,
  );
  try {
    return await save(found);
  } catch (error) {
    await files.release(ids, id).catch(() => {});
    throw error;
  }
}

export const releaseFiles = ({ social }, { _id, files }) =>
  social.files.release(
    (files || []).map((file) => file.id),
    _id,
  );

/** Whether the reader sees the thing that a file belongs to. */
async function mayOpen(ctx, { kind, messageId: id }) {
  const { social } = ctx.connection;
  const isFound = (opening) => opening.then(Boolean, () => false);
  switch (kind) {
    case "post":
      return isFound(openPost(ctx, id));
    case "comment": {
      const comment = ctx.user && (await social.comments.get(id));
      return !!comment && isFound(openPost(ctx, comment.postId));
    }
    case "story": {
      if (!ctx.user) return false;
      const viewer = await openViewer(ctx);
      return canSeeStory(viewer, await social.stories.get(id), ctx.now());
    }
    case "cover":
      return !!ctx.user && (await openViewer(ctx)).authors.has(id);
    default:
      return false;
  }
}

/** Sends a picture to someone who may see what it was posted with. */
export async function downloadPicture(ctx, request, id) {
  const { files } = ctx.connection.social;
  const file = /^[0-9a-f]{32}$/.test(id) ? await files.find(id) : null;
  if (!file) throw fail("Không tìm thấy tệp.", 404);
  const signedOk = hasValidFileSignature(
    "social",
    id,
    ctx.user?.id || "guest",
    request.url,
    ctx.fileSecret,
    ctx.now(),
  );
  const [use] = file.uses || [];
  const isAllowed =
    signedOk || (use ? await mayOpen(ctx, use) : file.ownerId === ctx.user?.id);
  if (!isAllowed) throw fail("Không tìm thấy tệp.", 404);
  return sendFile(files, file, request);
}
