import { pick } from "./i18n.js";

// Limits and vocabulary of the community: the server enforces them, the page
// shows them.
export const MAX_POST = 5000;
export const MAX_COMMENT = 2000;
export const MAX_POST_FILES = 10;
export const MAX_POST_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_COMPANIONS = 20;
export const MAX_TAGS = 20;
export const MAX_INTRO = 200;
export const MAX_REPORT = 500;
export const MAX_STORY = 250;
export const MAX_STORIES = 20;
export const STORY_MS = 24 * 60 * 60 * 1000;

/** Only short texts without anything else stand on a coloured background. */
export const MAX_ON_BACKGROUND = 130;
export const BACKGROUNDS = [
  "sunrise",
  "berry",
  "ocean",
  "forest",
  "violet",
  "night",
  "ribbon",
  "paper",
];

/** Reactions with their names, the plain "like" first. */
export const POST_REACTIONS = {
  "👍": ["Thích", "Нравится"],
  "❤️": ["Yêu thích", "Супер"],
  "😆": ["Haha", "Ха-ха"],
  "😮": ["Wow", "Ух ты"],
  "😢": ["Buồn", "Сочувствую"],
  "😡": ["Phẫn nộ", "Возмущает"],
};
export const LIKE = "👍";

/**
 * Who may see a post. Posts can also be for a group of the chat: that is the
 * audience "group", which goes by the group's own name.
 */
export const AUDIENCES = {
  public: {
    icon: "globe",
    name: ["Công khai", "Всем"],
    hint: [
      "Ai mở trang blog cũng xem được, kể cả khách chưa đăng nhập",
      "Все посетители блога, даже без входа",
    ],
  },
  members: {
    icon: "group",
    name: ["Thành viên Russo", "Участникам Russo"],
    hint: ["Mọi tài khoản đã đăng nhập", "Все, кто вошёл в аккаунт"],
  },
  friends: {
    icon: "friends",
    name: ["Bạn bè", "Друзьям"],
    hint: ["Bạn bè của bạn trong Cộng đồng", "Ваши друзья в сообществе"],
  },
  private: {
    icon: "lock",
    name: ["Chỉ mình tôi", "Только мне"],
    hint: ["Không ai khác xem được", "Больше никто не увидит"],
  },
};
export const STORY_AUDIENCES = ["members", "friends"];

/** How someone feels or what they are doing, after their name. */
export const FEELINGS = {
  happy: ["😊", "đang cảm thấy vui vẻ", "в хорошем настроении"],
  excited: ["🤩", "đang cảm thấy hào hứng", "в предвкушении"],
  proud: ["😎", "đang cảm thấy tự hào", "гордится собой"],
  thankful: ["🙏", "đang cảm thấy biết ơn", "говорит спасибо"],
  loved: ["🥰", "đang cảm thấy được yêu thương", "чувствует любовь"],
  strong: ["💪", "đang quyết tâm", "не сдаётся"],
  calm: ["😌", "đang cảm thấy bình yên", "в спокойном настроении"],
  thinking: ["🤔", "đang suy nghĩ", "размышляет"],
  worried: ["😰", "đang cảm thấy lo lắng", "волнуется"],
  tired: ["😫", "đang cảm thấy mệt", "хочет отдохнуть"],
  sad: ["😢", "đang cảm thấy buồn", "в грустном настроении"],
  studying: ["📚", "đang học tiếng Nga", "учит русский язык"],
  exam: ["📝", "đang ôn thi", "готовится к экзамену"],
  reading: ["📖", "đang đọc sách", "читает книгу"],
  music: ["🎧", "đang nghe nhạc", "слушает музыку"],
  film: ["🎬", "đang xem phim", "смотрит фильм"],
  tea: ["☕", "đang uống trà", "пьёт чай"],
  party: ["🎉", "đang ăn mừng", "празднует"],
  travel: ["✈️", "đang đi xa", "в пути"],
};
export function feelingText(feeling, lang) {
  const [emoji, vi, ru] = FEELINGS[feeling];
  return `${pick(lang, vi, ru)} ${emoji}`;
}

export const REPORT_REASONS = {
  spam: ["Spam hoặc quảng cáo", "Спам или реклама"],
  abuse: ["Xúc phạm, bắt nạt", "Оскорбления, травля"],
  sensitive: ["Nội dung nhạy cảm", "Неприемлемое содержание"],
  privacy: ["Lộ thông tin cá nhân", "Личные данные"],
  false: ["Thông tin sai sự thật", "Недостоверные сведения"],
  other: ["Lý do khác", "Другое"],
};

// The character before the sign is part of the match, because browsers without
// lookbehind could not load the page at all.
const TAG = /(^|[^\p{L}\p{M}\p{N}_&/#])#([\p{L}\p{M}\p{N}_]{1,50})/gu;

/** The #tags of a text, in lower case. A number alone, as in "#1", is none. */
export function tagsIn(text) {
  const tags = [...text.normalize("NFC").matchAll(TAG)]
    .map(([, , tag]) => tag.toLowerCase())
    .filter((tag) => /\p{L}/u.test(tag));
  return [...new Set(tags)].slice(0, MAX_TAGS);
}

/** `text` in pieces: `{ text }` and, where one stands, `{ text, tag }`. */
export function splitTags(text) {
  const parts = [];
  let end = 0;
  for (const { 0: match, 1: before, 2: tag, index } of text.matchAll(TAG)) {
    if (!/\p{L}/u.test(tag)) continue;
    const start = index + before.length;
    if (start > end) parts.push({ text: text.slice(end, start) });
    end = index + match.length;
    parts.push({
      text: text.slice(start, end),
      tag: tag.normalize("NFC").toLowerCase(),
    });
  }
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}

const TITLE = 120;

/** A post or comment in a few words, for lists and notifications. */
export function titleOf(content, lang) {
  const text = (content.text || content.poll?.question || "")
    .replace(/\s+/g, " ")
    .trim();
  if (text) return text.length > TITLE ? `${text.slice(0, TITLE)}…` : text;
  if (content.article)
    return pick(lang, content.article.title, content.article.titleRu);
  if (content.sticker) return pick(lang, "Nhãn dán", "Стикер");
  if (content.shared !== undefined || content.sharedId)
    return pick(lang, "Bài chia sẻ", "Репост");
  const [first] = content.files || [];
  if (first?.kind === "video") return pick(lang, "Video", "Видео");
  if (first) return pick(lang, "Ảnh", "Фото");
  return pick(lang, "Bài viết", "Публикация");
}

/**
 * The address of a place in the community: nothing for the feed, or one of
 * `post` (and a `comment` in it), `user`, `group`, `tag`, `find` and `view`.
 */
export function socialPath(place = {}) {
  const named = Object.entries(place).filter(([, value]) => value);
  return `/?${new URLSearchParams([["tab", "community"], ...named])}`;
}
