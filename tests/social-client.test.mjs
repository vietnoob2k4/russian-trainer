import test from "node:test";
import assert from "node:assert/strict";
import {
  agoText,
  languageOf,
  postParts,
  shortened,
} from "../src/lib/client/social-text.js";
import {
  commentsIn,
  emptyThread,
  isLoaded,
  withComment,
  withPage,
  withoutComment,
} from "../src/lib/client/social-thread.js";
import { socialPath, tagsIn } from "../src/lib/shared/social.js";

const comment = (id, parent = null, more = {}) => ({
  id,
  parent,
  replies: 0,
  ...more,
});
const ids = (thread, parent) => commentsIn(thread, parent).map(({ id }) => id);

test("times are short today and exact later", () => {
  // Half past ten in the evening in Vietnam.
  const now = Date.parse("2026-12-24T15:30:00Z");
  const ago = (minutes) => now - minutes * 60000;
  assert.equal(agoText(ago(0.5), "vi-ru", now), "Vừa xong");
  assert.equal(agoText(ago(59), "vi-ru", now), "59 phút");
  assert.equal(agoText(ago(61), "ru", now), "1 ч");
  assert.match(agoText(ago(23 * 60), "vi-ru", now), /^Hôm qua lúc 23:30$/);
  assert.match(agoText(ago(23 * 60), "ru", now), /^Вчера в 23:30$/);
  const older = agoText(ago(10 * 24 * 60), "vi-ru", now);
  assert.match(older, /14.12/);
  assert.doesNotMatch(older, /2026/);
  assert.match(agoText(ago(400 * 24 * 60), "vi-ru", now), /2025/);
});

test("a text falls into links, mentions and tags", () => {
  const text = "Xin chào @anna, đọc https://russo.vn/a#b nhé #ГлаголыДвижения!";
  const parts = postParts(text, ["anna"]);
  assert.equal(parts.map(({ value }) => value).join(""), text);
  const only = (type) => parts.filter((part) => part.type === type);
  assert.deepEqual(
    only("mention").map(({ value }) => value),
    ["@anna"],
  );
  assert.equal(only("link").length, 1);
  assert.deepEqual(
    only("tag").map(({ tag }) => tag),
    ["глаголыдвижения"],
    "the # inside an address starts no tag",
  );
  assert.deepEqual(tagsIn("#1 #A2 #a2 mail#x"), ["a2"]);
});

test("only Russian and Vietnamese are offered to be read or translated", () => {
  assert.equal(languageOf("Сегодня снег"), "ru");
  assert.equal(languageOf("Từ «дом» nghĩa là nhà"), "vi");
  assert.equal(languageOf("Hello there"), null);
  assert.equal(languageOf("🎉 100"), null);
});

test("long texts are cut between words, short ones stay whole", () => {
  assert.equal(shortened("ngắn thôi"), null);
  assert.equal(shortened("a".repeat(500)), null, "a little over is not cut");
  const text = "слово ".repeat(200).trim();
  const cut = shortened(text);
  assert.ok(cut.length <= 420 && text.startsWith(`${cut} `));
  const lines = Array.from({ length: 20 }, (_, i) => `dòng ${i}`).join("\n");
  assert.equal(shortened(lines).split("\n").length, 7);
});

test("comments keep their order and their numbers of answers", () => {
  let thread = withPage(emptyThread, null, {
    comments: [comment("b", null, { replies: 1 }), comment("a")],
    older: "a",
  });
  assert.deepEqual(ids(thread), ["a", "b"]);
  assert.ok(isLoaded(thread));
  assert.equal(isLoaded(thread, "b"), false);

  thread = withPage(thread, "b", { comments: [comment("b1", "b")] });
  thread = withComment(thread, comment("b2", "b"), true);
  // The same news twice, as when the answer and the live event both bring it.
  thread = withComment(thread, comment("b2", "b", { text: "sửa" }), true);
  assert.deepEqual(ids(thread, "b"), ["b1", "b2"]);
  assert.equal(thread.comments.b.replies, 2);
  assert.equal(thread.comments.b2.text, "sửa");

  thread = withoutComment(thread, comment("b1", "b"));
  thread = withoutComment(thread, comment("b1", "b"));
  assert.equal(thread.comments.b.replies, 1, "deleted twice, counted once");
  thread = withComment(thread, comment("b1", "b"), true);
  assert.deepEqual(ids(thread, "b"), ["b2"], "late news brings nothing back");

  thread = withoutComment(thread, comment("b"));
  assert.deepEqual(Object.keys(thread.comments), ["a"], "answers go with it");
});

test("a change to a comment that is not on screen adds nothing", () => {
  assert.equal(withComment(emptyThread, comment("x")), emptyThread);
});

test("places of the community have addresses that can be shared", () => {
  assert.equal(socialPath(), "/?tab=community");
  assert.equal(
    socialPath({ post: "p1", comment: "", user: null }),
    "/?tab=community&post=p1",
  );
  assert.equal(
    new URL(socialPath({ tag: "зима" }), "http://x").searchParams.get("tag"),
    "зима",
  );
});
