import test from "node:test";
import assert from "node:assert/strict";
import {
  aroundPage,
  emptyLog,
  isRun,
  reactionGroups,
  readersByMessage,
  withLatest,
  withMessage,
  withNewer,
  withOlder,
  withUpdate,
  withoutExpired,
  withoutMessage,
} from "../src/lib/client/chat-log.js";
import {
  excerptOf,
  isOnlyEmoji,
  mentionQuery,
  sizeText,
  textParts,
} from "../src/lib/client/chat-text.js";
import {
  activeText,
  lastLine,
  listOf,
  nameIn,
  titleOf,
  withoutExpiredLines,
} from "../src/lib/client/chat-names.js";

const m = (id, more = {}) => ({
  id,
  from: "a",
  text: id,
  createdAt: 0,
  ...more,
});
const ids = (log) => log.messages.map(({ id }) => id).join("");
const pageOf = (letters, more = {}) => ({
  messages: [...letters].map((id) => m(id)),
  ...more,
});

test("the log has no gaps and nothing twice", () => {
  let log = withLatest(emptyLog, pageOf("def", { hasMore: true }));
  assert.deepEqual([ids(log), log.hasMore, log.loaded], ["def", true, true]);
  log = withOlder(log, pageOf("abc", { hasMore: false }));
  assert.deepEqual([ids(log), log.hasMore], ["abcdef", false]);
  log = withMessage(withMessage(log, m("h")), m("g"));
  assert.equal(ids(log), "abcdefgh");
  assert.equal(ids(withMessage(log, m("h"))), "abcdefgh");

  // Reconnected: the newest page overlaps, and "i" came while it loaded.
  log = withMessage(log, m("i"));
  log = withLatest(log, pageOf("fgh", { hasMore: true }));
  assert.deepEqual([ids(log), log.hasMore], ["abcdefghi", false]);
  // Too much was missed: older messages would leave a gap.
  assert.equal(ids(withLatest(log, pageOf("xyz", { hasMore: true }))), "xyz");

  // Jumping into the past shows only what is next to it.
  let past = aroundPage(pageOf("bcd", { hasMore: true, hasNewer: true }));
  assert.equal(ids(withMessage(past, m("z"))), "bcd");
  past = withNewer(past, pageOf("ef", { hasNewer: false }));
  assert.equal(ids(withMessage(past, m("g"))), "bcdefg");
  assert.equal(
    ids(withLatest(aroundPage(pageOf("b", { hasNewer: true })), pageOf("yz"))),
    "yz",
  );
});

test("changes reach the message and the replies to it", () => {
  const quote = { id: "a", from: "a", kind: "text", text: "a" };
  const log = withLatest(emptyLog, {
    messages: [m("a"), m("b", { replyTo: quote })],
  });
  const edited = withUpdate(log, m("a", { text: "new", edited: true }));
  assert.equal(edited.messages[0].text, "new");
  assert.equal(edited.messages[1].replyTo.text, "new");
  const unsent = withUpdate(log, m("a", { text: "", unsent: true }));
  assert.deepEqual(unsent.messages[1].replyTo, {
    id: "a",
    from: "a",
    kind: "unsent",
    text: "",
  });
  assert.equal(ids(withoutMessage(log, "a")), "b");
  const timed = withLatest(emptyLog, {
    messages: [
      m("a", { expiresAt: new Date(5) }),
      m("b", { expiresAt: new Date(9) }),
      m("c"),
    ],
  });
  const later = withoutExpired(timed, 5);
  assert.deepEqual([ids(later.log), later.next], ["bc", 9]);
  assert.equal(withoutExpired(timed, 1).log, timed);
  assert.equal(withoutExpired(later.log, 9).next, null);
});

test("readers show under the last message they saw", () => {
  const messages = [m("a"), m("b", { from: "me" }), m("c", { from: "x" })];
  const readers = readersByMessage(messages, {
    x: "c",
    y: "b",
    z: "b",
    old: "0",
  });
  assert.deepEqual([...readers], [["b", ["y", "z"]]]);
  assert.deepEqual(reactionGroups({ x: "👍", y: "❤️", z: "❤️" }), [
    ["❤️", ["y", "z"]],
    ["👍", ["x"]],
  ]);
  assert.equal(isRun(m("a"), m("b", { createdAt: 299999 })), true);
  assert.equal(isRun(m("a"), m("b", { createdAt: 300000 })), false);
  assert.equal(isRun(m("a"), m("b", { from: "x" })), false);
  assert.equal(isRun(m("a", { event: {} }), m("b")), false);
  assert.equal(isRun(undefined, m("b")), false);
});

test("links and mentions are found in the text", () => {
  const show = (text, names) =>
    textParts(text, names)
      .map(({ type, value }) => (type === "text" ? value : `[${value}]`))
      .join("");
  assert.equal(
    show("Xem https://example.com/a?b=1#c. Hay (www.mail.ru/x)!"),
    "Xem [https://example.com/a?b=1#c]. Hay ([www.mail.ru/x])!",
  );
  assert.equal(
    show("https://ru.wikipedia.org/wiki/Мир_(станция), да"),
    "[https://ru.wikipedia.org/wiki/Мир_(станция)], да",
  );
  assert.equal(textParts("www.mail.ru/x")[0].href, "https://www.mail.ru/x");
  assert.equal(
    show("javascript:alert(1) data:x"),
    "javascript:alert(1) data:x",
  );
  const names = ["anna", "a.b", "all"];
  assert.equal(
    show("@Anna, @a.b. @anna... mail@anna.ru @annab @all", names),
    "[@Anna], [@a.b]. [@anna]... mail@anna.ru @annab [@all]",
  );
  assert.deepEqual(textParts(""), []);
  assert.equal(mentionQuery("Hi @An", 6), "an");
  assert.equal(mentionQuery("Hi @An", 4), "");
  assert.equal(mentionQuery("mail@An", 7), null);
  assert.equal(mentionQuery("@anna x", 7), null);
  assert.equal(mentionQuery("Привет @Ань", 11), "ань");
  // A match far into a message would be cut off in a list.
  const long = "Сегодня на уроке мы говорили про слово матрёшка и её историю";
  assert.equal(excerptOf(long, "матрешка"), "…про слово матрёшка и её историю");
  assert.equal(excerptOf(long, "урок"), long);
  assert.equal(excerptOf(`${"a".repeat(40)}bc`, "b"), "…bc");
});

test("a few emoji alone are shown large", () => {
  for (const text of ["👍", "❤️", "👩‍🏫 🇻🇳", "👍🏽😆😮", "☺️"])
    assert.equal(isOnlyEmoji(text), true, text);
  for (const text of ["", "1", "©x", "👍 ok", "👍👍👍👍", "#", "* 1"])
    assert.equal(isOnlyEmoji(text), false, text);
  assert.deepEqual([0, 999, 1000, 1536, 25 * 1024 * 1024].map(sizeText), [
    "0 B",
    "999 B",
    "1.0 KB",
    "1.5 KB",
    "25 MB",
  ]);
});

test("the list names, sorts and filters conversations", () => {
  const talk = (updatedAt, lastMessage, unread = 0) => ({
    updatedAt: new Date(updatedAt),
    lastMessage: { from: "anna", kind: "text", text: "Да", ...lastMessage },
    unread,
  });
  const anna = {
    id: "anna",
    kind: "person",
    username: "anna",
    nicknames: { anna: "Аня", me: "Thầy" },
    conversation: talk(3, {}, 2),
  };
  const boris = { id: "boris", kind: "person", username: "boris" };
  const group = {
    id: "g-1",
    kind: "group",
    username: "Nhóm A1",
    pinned: true,
    members: [{ id: "me", username: "teacher" }, boris],
    names: { me: "teacher", boris: "boris", old: "olga" },
    conversation: talk(1, { from: "old", kind: "image", text: "", count: 2 }),
  };
  const old = {
    id: "x",
    kind: "person",
    username: "xenia",
    archived: true,
    conversation: talk(9),
  };
  for (const person of [anna, boris, old]) person.pinned = false;
  const people = [boris, old, anna, group];
  const list = (options) => listOf(people, options).map(({ id }) => id);
  assert.deepEqual(list(), ["g-1", "anna", "boris"]);
  assert.deepEqual(list({ filter: "unread" }), ["anna"]);
  assert.deepEqual(list({ filter: "groups" }), ["g-1"]);
  assert.deepEqual(list({ filter: "archived" }), ["x"]);
  assert.deepEqual(list({ query: "ань" }), []);
  assert.deepEqual(list({ query: " АН" }), ["anna"]);
  assert.deepEqual(list({ query: "@Ánna" }), ["anna"]);
  assert.deepEqual(list({ query: "bor", filter: "archived" }), [
    "g-1",
    "boris",
  ]);

  assert.equal(titleOf(anna), "Аня");
  assert.equal(nameIn(group, "old"), "olga");
  assert.equal(nameIn(anna, "me"), "Thầy");
  assert.equal(lastLine(anna, "me", "vi-ru"), "Да");
  assert.equal(lastLine(group, "me", "vi-ru"), "olga: 2 ảnh");
  assert.equal(lastLine(group, "old", "ru"), "Вы: Фото: 2");
  const event = { kind: "event", event: { type: "left" } };
  group.conversation = talk(1, { from: "old", ...event });
  assert.equal(lastLine(group, "me", "vi-ru"), "olga đã rời nhóm.");

  const now = 1e12;
  const active = (minutes) =>
    activeText({ activeAt: now - minutes * 60000 }, "vi-ru", now);
  assert.equal(active(0), "Hoạt động 1 phút trước");
  assert.equal(active(180), "Hoạt động 3 giờ trước");
  assert.equal(active(3 * 1440), "Hoạt động 3 ngày trước");
  assert.equal(active(8 * 1440), "");
  assert.equal(activeText({ activeAt: null }, "vi-ru"), "");
  assert.equal(activeText({ online: true }, "ru"), "В сети");
});

test("what a message said leaves the list when its time is over", () => {
  const person = (id, end) => ({
    id,
    conversation: {
      unread: 1,
      lastMessage: {
        id: `m-${id}`,
        from: id,
        kind: "text",
        text: id,
        ...(end ? { expiresAt: new Date(end).toISOString() } : {}),
      },
    },
  });
  const people = [
    person("a", 1000),
    person("b", 5000),
    person("c"),
    { id: "d", conversation: null },
  ];

  // Nothing is over yet: the same list, so nothing renders again.
  let shown = withoutExpiredLines(people, 500);
  assert.equal(shown.people, people);
  assert.equal(shown.next, 1000);

  shown = withoutExpiredLines(people, 1000);
  assert.equal(shown.next, 5000);
  assert.deepEqual(shown.people[0].conversation, {
    unread: 1,
    lastMessage: { id: "m-a", from: "a", kind: "expired", text: "" },
  });
  assert.deepEqual(shown.people.slice(1), people.slice(1));
  assert.equal(
    lastLine({ ...shown.people[0], kind: "person" }, "me", "vi"),
    "Tin nhắn đã tự xóa",
  );

  shown = withoutExpiredLines(shown.people, 6000);
  assert.equal(shown.next, Infinity);
  assert.equal(withoutExpiredLines(shown.people, 6000).people, shown.people);
});
