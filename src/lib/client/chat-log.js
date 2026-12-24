import { quoteOf } from "../shared/chat.js";

/**
 * The part of a conversation that is on screen: a run of messages without
 * gaps. `hasMore` and `hasNewer` tell whether there are others before and
 * after it. Ids sort by time.
 */
export const emptyLog = {
  messages: [],
  hasMore: false,
  hasNewer: false,
  loaded: false,
};

const newest = (messages) => messages.at(-1)?.id || "";

/**
 * Puts in the newest page. Messages that arrived while it was loading stay,
 * and so do older ones unless something is missing in between.
 */
export function withLatest(log, page) {
  const latest = {
    messages: page.messages,
    hasMore: !!page.hasMore,
    hasNewer: false,
    loaded: true,
  };
  if (!log.loaded || log.hasNewer) return latest;
  const start = log.messages.findIndex((m) => m.id === page.messages[0]?.id);
  return {
    ...latest,
    messages: [
      ...log.messages.slice(0, Math.max(start, 0)),
      ...page.messages,
      ...log.messages.filter((m) => m.id > newest(page.messages)),
    ],
    hasMore: start > 0 ? log.hasMore : latest.hasMore,
  };
}

export const withOlder = (log, page) => ({
  ...log,
  messages: [...page.messages, ...log.messages],
  hasMore: page.hasMore,
});

export const withNewer = (log, page) => ({
  ...log,
  messages: [
    ...log.messages,
    ...page.messages.filter((m) => m.id > newest(log.messages)),
  ],
  hasNewer: page.hasNewer,
});

/** A page from the middle of the conversation takes the place of all. */
export const aroundPage = (page) => ({ ...page, loaded: true });

export function withMessage(log, message) {
  if (log.messages.some((m) => m.id === message.id))
    return withUpdate(log, message);
  // While older messages are on screen this one would leave a gap.
  if (log.hasNewer) return log;
  const messages = [...log.messages, message];
  if (message.id < newest(log.messages))
    messages.sort((a, b) => (a.id < b.id ? -1 : 1));
  return { ...log, messages };
}

/** A changed message; the replies on screen quote it as it is now. */
export function withUpdate(log, message) {
  const replyTo = quoteOf(message);
  return {
    ...log,
    messages: log.messages.map((m) => {
      if (m.id === message.id) return message;
      return m.replyTo?.id === message.id ? { ...m, replyTo } : m;
    }),
  };
}

export const withoutMessage = (log, id) => ({
  ...log,
  messages: log.messages.filter((m) => m.id !== id),
});

/** Without messages whose time is over, and when the next one will be. */
export function withoutExpired(log, now) {
  const times = log.messages
    .filter((m) => m.expiresAt)
    .map((m) => new Date(m.expiresAt).getTime());
  const later = times.filter((time) => time > now);
  const next = later.length ? Math.min(...later) : null;
  if (later.length === times.length) return { log, next };
  const isThere = (m) => !m.expiresAt || new Date(m.expiresAt) > now;
  return { log: { ...log, messages: log.messages.filter(isThere) }, next };
}

const RUN_MS = 5 * 60 * 1000;
/** Whether two messages belong together, as said in one breath. */
export const isRun = (a, b) =>
  !!a &&
  !!b &&
  a.from === b.from &&
  !a.event &&
  !b.event &&
  new Date(b.createdAt) - new Date(a.createdAt) < RUN_MS;

/**
 * Who has read until where: ids of messages to the people whose reading ends
 * there. People are not shown below what they wrote themselves.
 */
export function readersByMessage(messages, seen = {}) {
  const readers = new Map();
  for (const [userId, id] of Object.entries(seen)) {
    const last = messages.findLast((m) => m.id <= id);
    if (!last || last.from === userId) continue;
    readers.set(last.id, [...(readers.get(last.id) || []), userId]);
  }
  return readers;
}

/** Emoji with the ids of who chose them, the most popular first. */
export function reactionGroups(reactions) {
  const groups = new Map();
  for (const [userId, emoji] of Object.entries(reactions))
    groups.set(emoji, [...(groups.get(emoji) || []), userId]);
  return [...groups].sort(([, a], [, b]) => b.length - a.length);
}
