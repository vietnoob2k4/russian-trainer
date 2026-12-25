import { randomBytes } from "node:crypto";
import { MAX_POLL_OPTIONS, MAX_POLL_TEXT } from "../../shared/chat.js";
import { fail, listOf, messageIdOf, textOf } from "./input.mjs";

/** One selectable poll option. */
export const pollOptionOf = (text, by) => ({
  id: randomBytes(4).toString("hex"),
  text: textOf(text, {
    max: MAX_POLL_TEXT,
    message: `Lựa chọn cần 1–${MAX_POLL_TEXT} ký tự.`,
  }),
  by,
});

/** Validates and builds a new poll object shared by chat and social posts. */
export function pollOf(poll, userId) {
  const count = `Bình chọn cần 2–${MAX_POLL_OPTIONS} lựa chọn khác nhau.`;
  const texts = listOf(
    poll?.options,
    (text) => (typeof text === "string" ? text.trim() : text),
    { min: 2, max: MAX_POLL_OPTIONS, message: count },
  );
  return {
    question: textOf(poll.question, {
      max: MAX_POLL_TEXT,
      message: `Câu hỏi bình chọn cần 1–${MAX_POLL_TEXT} ký tự.`,
    }),
    multiple: poll.multiple === true,
    options: texts.map((text) => pollOptionOf(text, userId)),
    votes: {},
  };
}

/** Validates a user's selected poll option IDs against the poll definition. */
export function assertVote(poll, rawOptions, max = MAX_POLL_OPTIONS) {
  const wanted = listOf(rawOptions, messageIdOf, {
    min: 0,
    max,
    message: "Lựa chọn không hợp lệ.",
  });
  const { options = [], multiple } = poll || {};
  if (
    (!multiple && wanted.length > 1) ||
    !wanted.every((id) => options.some((option) => option.id === id))
  ) {
    throw fail("Lựa chọn không hợp lệ.");
  }
  return wanted;
}
