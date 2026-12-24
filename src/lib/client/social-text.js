import { pick } from "../shared/i18n.js";
import { splitTags } from "../shared/social.js";
import { chatDay, chatTime } from "./chat-dates.js";
import { textParts } from "./chat-text.js";

const DAY = 24 * 60 * 60 * 1000;

/** How long ago something was, and after a day when it was. */
export function agoText(value, lang, now = Date.now()) {
  const minutes = Math.floor((now - new Date(value)) / 60000);
  if (minutes < 1) return pick(lang, "Vừa xong", "Только что");
  if (minutes < 60) return pick(lang, `${minutes} phút`, `${minutes} мин`);
  const day = chatDay(value, lang);
  if (day === chatDay(now, lang)) {
    const hours = Math.floor(minutes / 60);
    return pick(lang, `${hours} giờ`, `${hours} ч`);
  }
  const time = chatTime(value, lang);
  if (day === chatDay(now - DAY, lang))
    return pick(lang, `Hôm qua lúc ${time}`, `Вчера в ${time}`);
  const isThisYear = day.slice(-4) === chatDay(now, lang).slice(-4);
  const date = isThisYear ? chatDay(value, lang, true) : day;
  return pick(lang, `${date} lúc ${time}`, `${date} в ${time}`);
}

/**
 * A text in pieces of the type "text", "link" (with its `href`), "mention"
 * and "tag" (with the `tag` it leads to). `names` are the user names that
 * count as mentions, in lower case.
 */
export const postParts = (text, names) =>
  textParts(text, names).flatMap((part) =>
    part.type === "text"
      ? splitTags(part.value).map(({ text: value, tag }) =>
          tag ? { type: "tag", value, tag } : { type: "text", value },
        )
      : [part],
  );

const count = (text, pattern) => (text.match(pattern) || []).length;

/** "ru", "vi" or null: what a text is mostly written in. */
export function languageOf(text) {
  const russian = count(text, /[а-яё]/gi);
  const latin = count(text, /\p{Script=Latin}/gu);
  if (russian >= 3 && russian > latin) return "ru";
  // Marks above and below letters tell it from other languages.
  return /[ăđơưạ-ỹ]/i.test(text) ? "vi" : null;
}

/** Where a long text is cut off for "see more", or null when it is short. */
export function shortened(text, { letters = 420, lines = 7 } = {}) {
  let end = text.length > letters * 1.25 ? letters : text.length;
  const breaks = [...text.matchAll(/\n/g)].map((match) => match.index);
  if (breaks.length >= lines * 1.4) end = Math.min(end, breaks[lines - 1]);
  if (end === text.length) return null;
  const space = text.lastIndexOf(" ", end);
  return text.slice(0, space > end * 0.8 ? space : end).trimEnd();
}
