import { fail } from "./errors.mjs";

export { fail };

/** The id of a person or a group, as conversations are named in requests. */
export function chatIdOf(value) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9-]{1,64}$/.test(value))
    throw fail("Người nhận không hợp lệ.");
  return value;
}

export function messageIdOf(value, message = "Tin nhắn không hợp lệ.") {
  if (typeof value !== "string" || !/^[a-z0-9-]{1,40}$/.test(value))
    throw fail(message);
  return value;
}

/** Distinct items of a list with `min` to `max` of them. */
export function listOf(value, read, { min = 1, max, message }) {
  if (!Array.isArray(value) || value.length > max) throw fail(message);
  const items = [...new Set(value.map(read))];
  if (items.length < min) throw fail(message);
  return items;
}

/** Trimmed text; `min` of 0 also takes a missing value for "". */
export function textOf(value, { min = 1, max, message }) {
  const text = typeof value === "string" ? value.trim() : "";
  if (
    text.length < min ||
    text.length > max ||
    (value !== undefined && typeof value !== "string")
  )
    throw fail(message);
  return text;
}

export function emojiOf(value) {
  if (typeof value !== "string" || !/^\p{RGI_Emoji}$/v.test(value))
    throw fail("Biểu tượng cảm xúc không hợp lệ.");
  return value;
}

export function choiceOf(value, choices, message) {
  if (!choices.includes(value)) throw fail(message);
  return value;
}

export function pairKey(a, b) {
  return [a, b].sort().join(":");
}
