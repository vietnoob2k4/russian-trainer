import { accentPattern } from "../shared/text-match.js";

// No lookbehind here: browsers without it could not load the page at all.
const TOKEN = /https?:\/\/[^\s<>"]+|www\.[^\s<>"]+\.[^\s<>"]+|@[a-z0-9_.-]+/gi;
const CLOSING = /[.,;:!?'")\]}»”…]+$/;

function linkOf(raw) {
  let value = raw.replace(CLOSING, "");
  // "https://ru.wikipedia.org/wiki/Мир_(станция)" keeps its bracket.
  if (value.includes("(") && raw[value.length] === ")") value += ")";
  return {
    type: "link",
    value,
    href: /^www\./i.test(value) ? `https://${value}` : value,
  };
}

function mentionOf(raw, before, names) {
  if (/[\w.-]/.test(before)) return null;
  const said = raw.slice(1).toLowerCase();
  // The last dots may belong to the sentence rather than to the name.
  const name = [said, said.replace(/[.-]+$/, "")].find((n) =>
    names.includes(n),
  );
  return name && { type: "mention", value: raw.slice(0, name.length + 1) };
}

/**
 * Splits a message into plain text, links and mentions. `names` are the
 * user names that count as mentions, in lower case.
 */
export function textParts(text, names = []) {
  const parts = [];
  let end = 0;
  for (const { 0: raw, index } of text.matchAll(TOKEN)) {
    const part =
      raw[0] === "@"
        ? mentionOf(raw, text[index - 1] || "", names)
        : linkOf(raw);
    if (!part) continue;
    if (index > end)
      parts.push({ type: "text", value: text.slice(end, index) });
    parts.push(part);
    end = index + part.value.length;
  }
  if (end < text.length) parts.push({ type: "text", value: text.slice(end) });
  return parts;
}

const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const EMOJI_PARTS =
  /\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|[\u200d\ufe0f\s]/gu;
/** Up to three emoji and nothing else are shown large, like stickers. */
export function isOnlyEmoji(text) {
  if (!text || text.length > 60 || !EMOJI.test(text)) return false;
  if (text.replace(EMOJI_PARTS, "")) return false;
  const compact = text.replace(/\s/g, "");
  const count =
    typeof Intl.Segmenter === "function"
      ? [...new Intl.Segmenter().segment(compact)].length
      : [...compact].length;
  return count <= 3;
}

/** The unfinished `@name`, or nickname, right before the cursor, or null. */
export function mentionQuery(text, cursor) {
  const match = /(?:^|\s)@([\p{L}\p{M}\p{N}_.-]*)$/u.exec(
    text.slice(0, cursor),
  );
  return match && match[1].toLowerCase();
}

const UNITS = ["B", "KB", "MB", "GB"];
export function sizeText(bytes) {
  let size = bytes;
  let unit = 0;
  while (size >= 1000 && unit < UNITS.length - 1) {
    size /= 1024;
    unit++;
  }
  return `${unit && size < 10 ? size.toFixed(1) : Math.round(size)} ${UNITS[unit]}`;
}

const BEFORE_MATCH = 18;

/** `text` from shortly before what was searched for, which would be cut off. */
export function excerptOf(text, query) {
  const { index = 0 } = text.match(RegExp(accentPattern(query), "i")) || {};
  if (index <= BEFORE_MATCH) return text;
  const start = text.indexOf(" ", index - BEFORE_MATCH) + 1;
  return `…${text.slice(start && start <= index ? start : index)}`;
}
