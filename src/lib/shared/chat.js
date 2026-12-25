import { pick } from "./i18n.js";

// Limits and vocabulary of the chat: the server enforces them, the page shows
// them.
export const MAX_TEXT = 2000;
export const MAX_FILES = 10;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_GROUP_NAME = 60;
export const MAX_NICKNAME = 40;
export const MAX_PINS = 50;
export const MAX_POLL_OPTIONS = 12;
export const MAX_POLL_TEXT = 120;
export const MAX_CALL = 8;
export const EDIT_MS = 15 * 60 * 1000;
export const DEFAULT_EMOJI = "👍";
export const REACTIONS = ["❤️", "😆", "😮", "😢", "😡", "👍"];
export const CHAT_THEMES = [
  "default",
  "ocean",
  "forest",
  "violet",
  "sunset",
  "candy",
  "night",
];
/** Seconds that messages stay when a conversation deletes them by itself. */
export const TTL_OPTIONS = [0, 86400, 604800];

// Every site theme has a doll; its first frames are different faces, and each
// face has something to say.
const STICKER_SETS = [
  "default",
  "red-gold",
  "christmas",
  "tet",
  "halloween",
  "new-year",
  "mid-autumn",
];
export const STICKER_WORDS = ["Привет!", "Спасибо!", "Ой!", "Ура!", "Хм…"];
export const STICKERS = STICKER_SETS.flatMap((set) =>
  STICKER_WORDS.map((_, face) => `${set}-${face}`),
);

export const isGroupId = (id) => typeof id === "string" && id.startsWith("g-");

/** What a message mainly is; also works on the summary kept for the list. */
export function kindOf(message) {
  if (message.kind) return message.kind;
  if (message.unsent || message.deletedAt) return "unsent";
  if (message.e2ee) return "e2ee";
  for (const kind of ["event", "call", "poll", "sticker", "place", "shared"])
    if (message[kind]) return kind;
  const [first, ...rest] = message.files || [];
  if (!first) return "text";
  return rest.every((file) => file.kind === first.kind) ? first.kind : "file";
}

const PREVIEW = 120;
export const previewOf = (message) =>
  (message.text || message.poll?.question || "").slice(0, PREVIEW);

/** What the conversation list needs to describe its latest message. */
export function summaryOf(message) {
  const { id, from, event, call, files, expiresAt } = message;
  return {
    id,
    from,
    kind: kindOf(message),
    text: previewOf(message),
    ...(event ? { event } : {}),
    ...(call ? { call } : {}),
    ...(files?.length ? { count: files.length, name: files[0].name } : {}),
    ...(expiresAt ? { expiresAt } : {}),
  };
}

/** What a reply shows of the message it answers. */
export function quoteOf(message) {
  const { id, from, files } = message;
  const kind = kindOf(message);
  return {
    id,
    from,
    kind,
    text: previewOf(message),
    ...(files?.length ? { name: files[0].name } : {}),
    ...(kind === "image" ? { picture: files[0].id } : {}),
  };
}

const clock = (seconds) => {
  const two = (n) => String(n).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours ? `${hours}:${two(minutes)}` : minutes}:${two(seconds % 60)}`;
};
export const durationText = (seconds) =>
  clock(Math.max(0, Math.round(Number(seconds) || 0)));

/** `own`: whether the reader is the one who called. */
export function callText({ video, status, seconds }, own, lang) {
  const name = video
    ? pick(lang, "Cuộc gọi video", "Видеозвонок")
    : pick(lang, "Cuộc gọi thoại", "Аудиозвонок");
  if (status === "ended") return `${name} · ${durationText(seconds)}`;
  if (status === "declined")
    return `${name} · ${pick(lang, "bị từ chối", "отклонён")}`;
  if (status === "missed")
    return own
      ? `${name} · ${pick(lang, "không có người trả lời", "без ответа")}`
      : `${name} · ${pick(lang, "bị nhỡ", "пропущен")}`;
  return `${name} · ${pick(lang, "đang diễn ra", "идёт")}`;
}

const ttlText = (seconds, lang) =>
  Number(seconds) === 86400
    ? pick(lang, "24 giờ", "24 часа")
    : pick(lang, "7 ngày", "7 дней");

/**
 * The sentence for something that happened in a conversation. `nameOf` gives
 * the name of a person, `me` is the reader.
 */
export function eventText({ type, targets = [], value }, by, options) {
  const { me, nameOf, lang } = options;
  const own = by === me;
  const who = (id) =>
    id === me
      ? pick(lang, id === by ? "chính mình" : "bạn", id === by ? "себя" : "вас")
      : nameOf(id);
  const list = targets.map(who).join(", ");
  // Vietnamese verbs do not change; Russian ones follow the subject.
  const say = (vi, ruOwn, ruOther) =>
    lang === "ru"
      ? own
        ? `Вы ${ruOwn}`
        : `${nameOf(by)} ${ruOther}`
      : `${own ? "Bạn" : nameOf(by)} ${vi}`;
  switch (type) {
    case "created":
      return say("đã tạo nhóm.", "создали группу.", "создал(а) группу.");
    case "added":
      return say(
        `đã thêm ${list} vào nhóm.`,
        `добавили в группу: ${list}.`,
        `добавил(а) в группу: ${list}.`,
      );
    case "removed":
      return say(
        `đã xóa ${list} khỏi nhóm.`,
        `удалили из группы: ${list}.`,
        `удалил(а) из группы: ${list}.`,
      );
    case "left":
      return say("đã rời nhóm.", "покинули группу.", "покидает группу.");
    case "name":
      return value
        ? say(
            `đã đặt tên nhóm là “${value}”.`,
            `назвали группу «${value}».`,
            `назвал(а) группу «${value}».`,
          )
        : say(
            "đã xóa tên nhóm.",
            "удалили название группы.",
            "удалил(а) название группы.",
          );
    case "photo":
      return value
        ? say(
            "đã đổi ảnh nhóm.",
            "сменили фото группы.",
            "сменил(а) фото группы.",
          )
        : say(
            "đã gỡ ảnh nhóm.",
            "удалили фото группы.",
            "удалил(а) фото группы.",
          );
    case "admin":
      return say(
        `đã chỉ định ${list} làm quản trị viên nhóm.`,
        `назначили администратором группы: ${list}.`,
        `назначил(а) администратором группы: ${list}.`,
      );
    case "unadmin":
      return say(
        `đã gỡ quyền quản trị viên nhóm của ${list}.`,
        `сняли права администратора: ${list}.`,
        `снял(а) права администратора: ${list}.`,
      );
    case "theme":
      return say("đã đổi chủ đề.", "сменили тему.", "сменил(а) тему.");
    case "emoji":
      return say(
        `đã đặt biểu tượng cảm xúc thành ${value}.`,
        `выбрали эмодзи ${value}.`,
        `выбрал(а) эмодзи ${value}.`,
      );
    case "nickname":
      return value
        ? say(
            `đã đặt biệt danh cho ${list} là “${value}”.`,
            `дали прозвище «${value}»: ${list}.`,
            `дал(а) прозвище «${value}»: ${list}.`,
          )
        : say(
            `đã xóa biệt danh của ${list}.`,
            `удалили прозвище: ${list}.`,
            `удалил(а) прозвище: ${list}.`,
          );
    case "pin":
      return say(
        "đã ghim một tin nhắn.",
        "закрепили сообщение.",
        "закрепил(а) сообщение.",
      );
    case "ttl":
      return Number(value)
        ? say(
            `đã bật tin nhắn tự xóa sau ${ttlText(value, lang)}.`,
            `включили удаление сообщений через ${ttlText(value, lang)}.`,
            `включил(а) удаление сообщений через ${ttlText(value, lang)}.`,
          )
        : say(
            "đã tắt tin nhắn tự xóa.",
            "отключили автоудаление сообщений.",
            "отключил(а) автоудаление сообщений.",
          );
    case "secret":
      return value
        ? say(
            "đã bật mã hóa đầu cuối (Secret Chat).",
            "включили сквозное шифрование (секретный чат).",
            "включил(а) сквозное шифрование (секретный чат).",
          )
        : say(
            "đã tắt mã hóa đầu cuối.",
            "отключили сквозное шифрование.",
            "отключил(а) сквозное шифрование.",
          );
    default:
      return "";
  }
}

/** One line about a message, without its sender. Takes `eventText` options. */
export function messageText(message, options) {
  const { me, lang } = options;
  const { text, files, from } = message;
  const count = message.count || files?.length || 1;
  switch (kindOf(message)) {
    case "unsent":
      return pick(lang, "Tin nhắn đã thu hồi", "Сообщение удалено");
    case "e2ee":
      return pick(
        lang,
        "🔒 Tin nhắn mã hóa đầu cuối",
        "🔒 Зашифрованное сообщение",
      );
    case "hidden":
      return pick(lang, "Bạn đã gỡ một tin nhắn", "Вы удалили сообщение");
    case "expired":
      return pick(lang, "Tin nhắn đã tự xóa", "Сообщение удалено по таймеру");
    case "event":
      return eventText(message.event, from, options);
    case "call":
      return callText(message.call, from === me, lang);
    case "poll":
      return `${pick(lang, "Bình chọn", "Опрос")}: ${text || message.poll?.question || ""}`;
    case "sticker":
      return pick(lang, "Nhãn dán", "Стикер");
    case "place":
      return pick(lang, "Vị trí", "Геопозиция");
    case "shared":
      return text || pick(lang, "Đã chia sẻ một bài viết", "Публикация");
    case "image":
      return (
        text ||
        (count > 1
          ? pick(lang, `${count} ảnh`, `Фото: ${count}`)
          : pick(lang, "Ảnh", "Фото"))
      );
    case "video":
      return text || pick(lang, "Video", "Видео");
    case "audio":
      return text || pick(lang, "Tin nhắn thoại", "Голосовое сообщение");
    case "file":
      return (
        text ||
        `${pick(lang, "Tệp", "Файл")}: ${message.name || files?.[0]?.name || ""}`
      );
    default:
      return text || "";
  }
}
