import { messageText } from "../shared/chat.js";
import { pick } from "../shared/i18n.js";
import { fold } from "../shared/text-match.js";

// `person` is an entry of the conversation list: a person or a group.

/** What the reader sees as the name of a conversation. */
export const titleOf = (person) =>
  (person.kind === "person" && person.nicknames?.[person.id]) ||
  person.username;

/** The name someone has in a conversation, also after leaving it. */
export function nameIn(person, userId) {
  const member =
    person.kind === "group"
      ? person.members.find(({ id }) => id === userId)
      : person.id === userId && person;
  return (
    person.nicknames?.[userId] ||
    member?.username ||
    person.names?.[userId] ||
    "…"
  );
}

export const isMuted = (person) => person.muted > Date.now();

/** One line about a message of a conversation, with who sent it. */
export function lineOf(person, message, me, lang) {
  const text = messageText(message, {
    me,
    lang,
    nameOf: (id) => nameIn(person, id),
  });
  const kind = message.kind;
  if (["event", "call", "hidden", "expired"].includes(kind)) return text;
  if (message.from === me) return `${pick(lang, "Bạn", "Вы")}: ${text}`;
  return person.kind === "group"
    ? `${nameIn(person, message.from)}: ${text}`
    : text;
}

export const lastLine = (person, me, lang) =>
  lineOf(person, person.conversation.lastMessage, me, lang);

/**
 * The list without what messages said whose time is over, and when the next
 * one ends, which is Infinity if none does.
 */
export function withoutExpiredLines(people, now) {
  const ends = people.map(({ conversation }) => {
    const end = conversation?.lastMessage.expiresAt;
    return end ? new Date(end).getTime() : Infinity;
  });
  const next = Math.min(...ends.filter((end) => end > now), Infinity);
  if (ends.every((end) => end > now)) return { people, next };
  const expired = ({ conversation, ...person }) => {
    const { id, from } = conversation.lastMessage;
    const lastMessage = { id, from, kind: "expired", text: "" };
    return { ...person, conversation: { ...conversation, lastMessage } };
  };
  return {
    people: people.map((person, i) =>
      ends[i] > now ? person : expired(person),
    ),
    next,
  };
}

const timeOf = (person) =>
  new Date(person.conversation?.updatedAt || 0).getTime();
export const byRecent = (a, b) =>
  Number(b.pinned) - Number(a.pinned) ||
  timeOf(b) - timeOf(a) ||
  titleOf(a).localeCompare(titleOf(b));

export const isUnread = (person) => person.conversation?.unread > 0;
const FILTERS = {
  all: (person) => !person.archived,
  unread: (person) => !person.archived && isUnread(person),
  groups: (person) => !person.archived && person.kind === "group",
  archived: (person) => person.archived,
};

/**
 * The conversations of the list, pinned and recent ones first. A search looks
 * everywhere, by name, nickname and the people in a group.
 */
export function listOf(people, { filter = "all", query = "" } = {}) {
  const wanted = fold(query);
  const matches = (person) =>
    [
      person.username,
      ...Object.values(person.nicknames || {}),
      ...(person.members || []).map((member) => member.username),
    ].some((name) => fold(name).includes(wanted));
  return people.filter(wanted ? matches : FILTERS[filter]).sort(byRecent);
}

/** "Hoạt động 5 phút trước", or "" when it is unknown or long ago. */
export function activeText(person, lang, now = Date.now()) {
  if (person.online) return pick(lang, "Đang hoạt động", "В сети");
  const minutes = Math.max(1, Math.round((now - person.activeAt) / 60000));
  if (!person.activeAt || minutes >= 7 * 24 * 60) return "";
  const [count, vi, ru] =
    minutes < 60
      ? [minutes, "phút", "мин"]
      : minutes < 24 * 60
        ? [Math.round(minutes / 60), "giờ", "ч"]
        : [Math.round(minutes / 60 / 24), "ngày", "дн"];
  return pick(
    lang,
    `Hoạt động ${count} ${vi} trước`,
    `В сети ${count} ${ru} назад`,
  );
}
