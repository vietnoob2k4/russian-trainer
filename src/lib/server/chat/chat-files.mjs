import { randomBytes } from "node:crypto";
import { MAX_FILE_BYTES } from "../../shared/chat.js";
import { readBytes } from "../http/read-bytes.mjs";
import { fail } from "./chat-input.mjs";

const CHUNK = 4 * 1024 * 1024;
// Uploads that are never sent disappear after a day.
const PENDING_MS = 24 * 60 * 60 * 1000;
export const DEFAULT_STORAGE_MB = 200;

const ascii = (bytes, start, end) =>
  bytes.subarray(start, end).toString("latin1");

/**
 * What the content really is, whatever the sender claims. Only pictures, sound
 * and video get a type of their own; everything else is a file to download.
 * `claimed` only decides between sound and video, which share containers.
 */
export function sniffFile(bytes, claimed = "") {
  const media = (container) =>
    claimed.startsWith("audio/")
      ? { kind: "audio", mime: `audio/${container}` }
      : { kind: "video", mime: `video/${container}` };
  const head = ascii(bytes, 0, 12);
  if (head.startsWith("\x89PNG\r\n\x1a\n"))
    return { kind: "image", mime: "image/png" };
  if (head.startsWith("\xff\xd8\xff"))
    return { kind: "image", mime: "image/jpeg" };
  if (/^GIF8[79]a/.test(head)) return { kind: "image", mime: "image/gif" };
  if (head.startsWith("RIFF") && head.endsWith("WEBP"))
    return { kind: "image", mime: "image/webp" };
  if (head.startsWith("RIFF") && head.endsWith("WAVE"))
    return { kind: "audio", mime: "audio/wav" };
  if (head.startsWith("\x1a\x45\xdf\xa3")) return media("webm");
  if (head.startsWith("OggS")) return media("ogg");
  if (head.slice(4, 8) === "ftyp") {
    const brand = head.slice(8, 12);
    if (/^(heic|heix|hevc|mif1|msf1|avif)$/.test(brand))
      return { kind: "file", mime: "application/octet-stream" };
    if (brand === "M4A ") return { kind: "audio", mime: "audio/mp4" };
    return media("mp4");
  }
  if (
    head.startsWith("ID3") ||
    (claimed === "audio/mpeg" && bytes[0] === 0xff && bytes[1] >= 0xe0)
  )
    return { kind: "audio", mime: "audio/mpeg" };
  return { kind: "file", mime: "application/octet-stream" };
}

const publicFile = ({ _id, uses, ownerId, expiresAt, createdAt, ...file }) => ({
  id: _id,
  ...file,
});

/**
 * Attachments, kept in MongoDB so that only people in the conversation can get
 * them. The content is stored in pieces: a document holds at most 16 MB, and
 * players ask for parts of a video. `uses` lists the messages with the file;
 * it is deleted with the last of them. The community keeps its pictures in a
 * store of the same kind, under a `name` of its own.
 */
export function createChatFiles(
  db,
  {
    now = Date.now,
    name = "chat",
    maxBytes = DEFAULT_STORAGE_MB * 1024 * 1024,
    maxPerOwner = Infinity,
    fullText = "Kho tệp của phần nhắn tin đã đầy. Hãy báo người quản lý.",
  } = {},
) {
  const files = db.collection(`${name}_files`);
  const chunks = db.collection(`${name}_file_chunks`);

  async function sizeOf($match) {
    const [stored] = await files
      .aggregate([
        { $match },
        { $group: { _id: null, total: { $sum: "$size" } } },
      ])
      .toArray();
    return stored?.total || 0;
  }

  async function drop(ids) {
    if (!ids.length) return;
    await chunks.deleteMany({ fileId: { $in: ids } });
    await files.deleteMany({ _id: { $in: ids } });
  }

  /** `null` keeps the files for as long as a message has them. */
  async function expire(ids, expiresAt) {
    const update = expiresAt
      ? { $set: { expiresAt } }
      : { $unset: { expiresAt: "" } };
    await files.updateMany({ _id: { $in: ids } }, update);
    await chunks.updateMany({ fileId: { $in: ids } }, update);
  }

  return {
    async initialize() {
      const ttl = { expireAfterSeconds: 0 };
      await files.createIndex({ expiresAt: 1 }, ttl);
      await chunks.createIndex({ expiresAt: 1 }, ttl);
      await chunks.createIndex({ fileId: 1, index: 1 });
    },

    /** Stores an upload; it stays only if a message takes it. */
    async save(ownerId, bytes, { type, ...details }) {
      if ((await sizeOf({})) + bytes.length > maxBytes)
        throw fail(fullText, 507);
      if (
        maxPerOwner < Infinity &&
        (await sizeOf({ ownerId })) + bytes.length > maxPerOwner
      )
        throw fail(
          `Ảnh và video của bạn đã đạt mức tối đa ${Math.round(maxPerOwner / 1024 / 1024)} MB. Hãy xóa bớt bài cũ.`,
          507,
        );
      const _id = randomBytes(16).toString("hex");
      const expiresAt = new Date(now() + PENDING_MS);
      const file = {
        _id,
        ownerId,
        ...details,
        ...sniffFile(bytes, type),
        size: bytes.length,
        uses: [],
        expiresAt,
        createdAt: new Date(now()),
      };
      // The entry goes last: without it, leftover pieces expire on their own.
      for (let index = 0; index * CHUNK < bytes.length; index++)
        await chunks.insertOne({
          _id: `${_id}:${index}`,
          fileId: _id,
          index,
          data: bytes.subarray(index * CHUNK, (index + 1) * CHUNK),
          expiresAt,
        });
      await files.insertOne(file);
      return publicFile(file);
    },

    /** Uploads of `ownerId` that no message has yet, in the order asked. */
    async pending(ids, ownerId) {
      const rows = await files.find({ _id: { $in: ids }, ownerId }).toArray();
      const found = ids.map((id) =>
        rows.find((row) => row._id === id && !row.uses.length),
      );
      if (!found.every(Boolean))
        throw fail("Không tìm thấy tệp đính kèm. Hãy tải lên lại.", 404);
      return found.map(publicFile);
    },

    /** Gives files to a message, which may itself end at `expiresAt`. */
    async attach(ids, use, expiresAt = null) {
      const rows = await files.find({ _id: { $in: ids } }).toArray();
      await files.updateMany({ _id: { $in: ids } }, { $push: { uses: use } });
      // A forwarded file lives as long as the last message that has it.
      const lasting = (row) =>
        row.uses.length && (!row.expiresAt || row.expiresAt > expiresAt);
      const changed = expiresAt ? rows.filter((row) => !lasting(row)) : rows;
      await expire(
        changed.map((row) => row._id),
        expiresAt,
      );
    },

    /** Takes files from a message and deletes those that no other one has. */
    async release(ids, messageId) {
      if (!ids.length) return;
      await files.updateMany(
        { _id: { $in: ids } },
        { $pull: { uses: { messageId } } },
      );
      const unused = await files
        .find({ _id: { $in: ids }, uses: { $size: 0 } })
        .toArray();
      await drop(unused.map((row) => row._id));
    },

    find: (id) => files.findOne({ _id: id }),

    /** Bytes `start` to `end` of a file, both included, piece by piece. */
    stream(id, start, end) {
      let position = start;
      return new ReadableStream({
        async pull(controller) {
          const index = Math.floor(position / CHUNK);
          const piece = await chunks.findOne({ _id: `${id}:${index}` });
          if (!piece) throw new Error("Missing part of a file");
          const from = index * CHUNK;
          // The driver returns its own Binary type, with the bytes as value().
          const bytes = piece.data.value?.() ?? piece.data;
          controller.enqueue(bytes.subarray(position - from, end + 1 - from));
          position = from + CHUNK;
          if (position > end) controller.close();
        },
      });
    },
  };
}

// Programs have no place in a chat, whoever seems to have sent them.
const PROGRAMS =
  /\.(exe|msi|bat|cmd|com|scr|pif|ps1|vbs|vbe|jse|wsf|hta|lnk|reg|jar|apk)$/i;
const MAX_NAME = 120;

/** Without path, control or direction characters, which can disguise a name. */
function fileNameOf(value) {
  const name = (value || "")
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069/\\]/g, "_")
    .trim();
  if (name.length <= MAX_NAME) return name || "file";
  const extension = /\.[^.]{1,10}$/.exec(name)?.[0] || "";
  return name.slice(0, MAX_NAME - extension.length) + extension;
}

/** Reads one file as the body of a request; the query says what it is. */
export async function receiveFile(request, maxBytes) {
  const query = new URL(request.url).searchParams;
  const name = fileNameOf(query.get("name"));
  if (PROGRAMS.test(name)) throw fail("Không gửi được tệp chương trình.");
  const bytes = await readBytes(request, maxBytes);
  if (!bytes) throw fail(`Mỗi tệp tối đa ${maxBytes / 1024 / 1024} MB.`, 413);
  if (!bytes.length) throw fail("Tệp không có nội dung.");
  // Only for laying out the page before the file itself has loaded.
  const details = { name, type: query.get("type") || "" };
  for (const [key, max] of [
    ["width", 20000],
    ["height", 20000],
    ["seconds", 86400],
  ]) {
    const value = Math.round(Number(query.get(key)));
    if (value > 0 && value <= max) details[key] = value;
  }
  const peaks = query.get("peaks") || "";
  if (/^\d{1,60}$/.test(peaks)) details.peaks = peaks;
  return { bytes, details };
}

export async function uploadFile(ctx, request) {
  if (ctx.limited("upload"))
    throw fail("Bạn tải tệp lên quá nhanh. Hãy chờ một phút.", 429);
  const { bytes, details } = await receiveFile(request, MAX_FILE_BYTES);
  return {
    file: await ctx.connection.chatFiles.save(ctx.user.id, bytes, details),
  };
}

/** The bytes asked for in a Range header: null for all, false if impossible. */
function rangeOf(header, size) {
  const [, from, to] = /^bytes=(\d*)-(\d*)$/.exec(header || "") || [];
  if (!from && !to) return null;
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  return start <= end && { start, end };
}

/** Sends a file to someone who has it in one of their conversations. */
export async function downloadFile({ connection, user }, request, id) {
  const { chat, chatFiles } = connection;
  const file = /^[0-9a-f]{32}$/.test(id) ? await chatFiles.find(id) : null;
  const mayOpen =
    file &&
    (file.uses.length
      ? await chat.isInAny(
          file.uses.map((use) => use.conversationId),
          user.id,
        )
      : file.ownerId === user.id);
  if (!mayOpen) throw fail("Không tìm thấy tệp.", 404);
  return sendFile(chatFiles, file, request);
}

/** The answer with a stored file, or the part of it that was asked for. */
export function sendFile(store, file, request) {
  const { _id: id, size, mime, kind, name } = file;
  const range = rangeOf(request.headers.get("range"), size);
  if (range === false)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${size}` },
    });
  const { start, end } = range || { start: 0, end: size - 1 };
  const isDownload =
    kind === "file" || new URL(request.url).searchParams.has("download");
  return new Response(store.stream(id, start, end), {
    status: range ? 206 : 200,
    headers: {
      "Content-Type": mime,
      "Content-Length": String(end - start + 1),
      "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`,
      ...(range ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
      // Files come from other people: never run anything in them.
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
