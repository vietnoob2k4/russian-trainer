// The whole app shows Vietnamese time, wherever the browser is.
const timeZone = "Asia/Ho_Chi_Minh";
const locale = (lang) => (lang === "ru" ? "ru-RU" : "vi-VN");

export const chatTime = (value, lang) =>
  new Date(value).toLocaleTimeString(locale(lang), {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  });

/** Calendar day of `value`; `short` leaves the year out. */
export const chatDay = (value, lang, short = false) =>
  new Date(value).toLocaleDateString(locale(lang), {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    ...(short ? {} : { year: "numeric" }),
  });

/** The time for today, otherwise the day. */
export const chatWhen = (value, lang) =>
  chatDay(value) === chatDay(Date.now())
    ? chatTime(value, lang)
    : chatDay(value, lang, true);
