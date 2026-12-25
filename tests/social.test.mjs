import test from "node:test";
import assert from "node:assert/strict";
import { socialFixture } from "./helpers/social-fixture.mjs";

test("each audience decides who sees a post", async (t) => {
  const { anna, boris, teacher, visitor, befriend, createGroup } =
    await socialFixture(t);
  await befriend(anna, teacher);
  const groupId = await createGroup("A1", ["anna"]);
  await anna.publish("public", { audience: "public" });
  await anna.publish("members");
  await anna.publish("friends", { audience: "friends" });
  await anna.publish("private", { audience: "private" });
  await anna.publish("group", { audience: "group", groupId });

  assert.deepEqual(await anna.sees(), [
    "group",
    "private",
    "friends",
    "members",
    "public",
  ]);
  assert.deepEqual(await teacher.sees(), [
    "group",
    "friends",
    "members",
    "public",
  ]);
  assert.deepEqual(await boris.sees(), ["members", "public"]);
  assert.deepEqual(await visitor.sees(), ["public"]);
  assert.deepEqual(await teacher.sees("group", { id: groupId }), ["group"]);
  assert.deepEqual(await boris.sees("group", { id: groupId }), []);

  // The address of a post does not help those who may not see it.
  const { posts } = await anna.act("feed", { feed: "all" });
  const idOf = (text) => posts.find((post) => post.text === text).id;
  for (const text of ["friends", "private", "group"]) {
    const answer = await boris.ask("post", { id: idOf(text) });
    assert.equal(answer.status, 404, text);
  }
  assert.equal(
    (await visitor.ask("post", { id: idOf("members") })).status,
    404,
  );
  assert.equal((await visitor.ask("post", { id: idOf("public") })).status, 200);
  // Nobody can write into a group that they are not in.
  const outside = await boris.ask("publish", {
    text: "Привет",
    audience: "group",
    groupId,
  });
  assert.equal(outside.status, 403);
});

test("visitors read public posts without learning who reacted", async (t) => {
  const { anna, boris, visitor } = await socialFixture(t);
  const post = await anna.publish("Всем привет", { audience: "public" });
  await boris.act("react", { id: post.id, emoji: "❤️" });
  const { posts, people } = await visitor.act("feed", { feed: "all" });
  assert.deepEqual(posts[0].reactions, { 0: "❤️" });
  assert.deepEqual(
    people.map((person) => person.username),
    ["anna"],
  );
  assert.equal(people[0].roles, undefined);
  for (const action of [
    "home",
    "comments",
    "publish",
    "react",
    "comment",
    "stories",
    "upload",
  ])
    assert.equal((await visitor.ask(action)).status, 401, action);
  assert.equal((await visitor.ask("nothing")).status, 404);
  // A wall is there for visitors as soon as it has something public.
  assert.equal((await visitor.ask("profile", { id: anna.id })).status, 200);
  assert.equal((await visitor.ask("profile", { id: boris.id })).status, 404);
  // Guests cannot run unindexed regex search across all community posts.
  assert.equal(
    (await visitor.ask("feed", { feed: "find", id: "привет" })).status,
    400,
  );
});

test("posts keep a feeling, a background, tags and a blog article", async (t) => {
  const { anna, boris } = await socialFixture(t);
  const post = await anna.publish("Учу #Глаголы и #từ_vựng, урок #1", {
    feeling: "studying",
    background: "ocean",
  });
  assert.equal(post.feeling, "studying");
  assert.equal(post.background, "ocean");
  assert.deepEqual(await boris.sees("tag", { id: "глаголы" }), [post.text]);
  assert.deepEqual(await boris.sees("tag", { id: "TỪ_VỰNG" }), [post.text]);
  assert.deepEqual(await boris.sees("tag", { id: "1" }), []);
  assert.deepEqual(await boris.sees("find", { id: "глаголы" }), [post.text]);
  const { tags } = await boris.act("home");
  assert.deepEqual(
    tags.map(({ tag }) => tag),
    ["từ_vựng", "глаголы"].sort((a, b) => a.localeCompare(b)),
  );

  const long = await anna.publish("я".repeat(200), { background: "ocean" });
  assert.equal(long.background, null, "long texts have no background");
  const onlyFeeling = await anna.publish("", { feeling: "happy" });
  assert.equal(onlyFeeling.feeling, "happy");
  assert.equal(
    (await anna.ask("publish", { audience: "members" })).status,
    400,
  );
  for (const wrong of [
    { feeling: "hungry" },
    { background: "url(x)" },
    { audience: "everyone" },
    { audience: undefined },
    { text: "a".repeat(5001) },
    { article: "no-such-article" },
  ]) {
    const { status } = await anna.ask("publish", {
      text: "x",
      audience: "members",
      ...wrong,
    });
    assert.ok([400, 404].includes(status), JSON.stringify(wrong));
  }
});

test("a blog article in a post is the published one", async (t) => {
  const { anna, boris, db } = await socialFixture(t);
  const article = {
    category: "grammar",
    categoryLabel: "Ngữ pháp",
    level: "A1",
    titleVi: "Sáu cách",
    titleRu: "Шесть падежей",
  };
  await db.collection("blog_posts").insertMany([
    { _id: "a", slug: "sau-cach", status: "published", ...article },
    { _id: "b", slug: "nhap", status: "draft", ...article },
  ]);
  const post = await anna.publish("Hay lắm", { article: "sau-cach" });
  assert.deepEqual(post.article, {
    slug: "sau-cach",
    title: "Sáu cách",
    titleRu: "Шесть падежей",
    level: "A1",
    category: "Ngữ pháp",
    categoryRu: "Ngữ pháp",
  });
  const draft = await boris.ask("publish", {
    text: "",
    audience: "members",
    article: "nhap",
  });
  assert.equal(draft.status, 404);
});

test("only the author changes a post, and moderators can remove it", async (t) => {
  const { anna, boris, admin } = await socialFixture(t);
  const post = await anna.publish("Как дила?");
  const edit = { id: post.id, text: "Как дела? #привет" };
  assert.equal((await boris.ask("edit", edit)).status, 403);
  const { post: edited } = await anna.act("edit", edit);
  assert.equal(edited.text, "Как дела? #привет");
  assert.equal(edited.edited, true);
  assert.equal(edited.audience, "members");
  assert.deepEqual(await boris.sees("tag", { id: "привет" }), [edited.text]);
  assert.equal((await anna.ask("edit", { id: post.id, text: "" })).status, 400);
  // Fewer people may see it from now on.
  await anna.act("edit", { id: post.id, audience: "private" });
  assert.deepEqual(await boris.sees(), []);
  await anna.act("edit", { id: post.id, audience: "members" });
  assert.equal(
    (await anna.act("post", { id: post.id })).post.text,
    edited.text,
  );

  assert.equal((await boris.ask("delete", { id: post.id })).status, 403);
  await admin.act("delete", { id: post.id });
  assert.deepEqual(await anna.sees(), []);
  const [notice] = await anna.bell();
  assert.equal(notice.kind, "social_removed");
  assert.equal(notice.title, edited.text);
  assert.equal((await anna.ask("post", { id: post.id })).status, 404);
});

test("reactions and votes count once per person", async (t) => {
  const { anna, boris, teacher } = await socialFixture(t);
  const post = await anna.publish("Lịch học?", {
    poll: { question: "Mấy giờ?", options: ["8h", "9h"], multiple: false },
  });
  await boris.act("react", { id: post.id, emoji: "👍" });
  await teacher.act("react", { id: post.id, emoji: "😆" });
  const { post: counts } = await boris.act("react", {
    id: post.id,
    emoji: "❤️",
  });
  assert.deepEqual(counts.reactions, { [boris.id]: "❤️", [teacher.id]: "😆" });
  await boris.act("react", { id: post.id, emoji: null });
  assert.equal(
    (await boris.ask("react", { id: post.id, emoji: "🍕" })).status,
    400,
  );
  const [eight, nine] = post.poll.options.map((option) => option.id);
  const vote = (options) => boris.ask("vote", { id: post.id, options });
  assert.equal((await vote([eight])).status, 200);
  assert.equal((await vote([nine])).status, 200);
  assert.equal((await vote([eight, nine])).status, 400);
  assert.equal((await vote(["nothing"])).status, 400);
  const { post: now } = await anna.act("post", { id: post.id });
  assert.deepEqual(now.reactions, { [teacher.id]: "😆" });
  assert.deepEqual(now.poll.votes, { [boris.id]: [nine] });

  // The author hears of all reactions in one notification.
  const reacted = (await anna.bell()).filter((n) => n.kind === "social_react");
  assert.equal(reacted.length, 1);
  assert.deepEqual(
    [reacted[0].by, reacted[0].emoji, reacted[0].count],
    ["teacher", "😆", 2],
  );
});

test("comments have one level of answers and tell who is concerned", async (t) => {
  const { anna, boris, teacher, visitor } = await socialFixture(t);
  const post = await anna.publish("Вопрос", { audience: "public" });
  const first = await boris.comment(post.id, "Ответ");
  const answer = await teacher.comment(post.id, "@boris верно", {
    parent: first.id,
  });
  const deeper = await anna.comment(post.id, "Спасибо!", { parent: answer.id });
  assert.equal(answer.parent, first.id);
  assert.equal(deeper.parent, first.id, "an answer to an answer moves up");

  const { comments } = await anna.act("comments", { post: post.id });
  assert.deepEqual(
    comments.map(({ text, replies }) => [text, replies]),
    [["Ответ", 2]],
  );
  const { comments: answers } = await anna.act("comments", {
    post: post.id,
    parent: first.id,
  });
  assert.deepEqual(
    answers.map(({ text }) => text),
    ["@boris верно", "Спасибо!"],
  );
  assert.equal((await anna.act("post", { id: post.id })).post.comments, 3);
  assert.equal((await visitor.ask("comments", { post: post.id })).status, 401);

  const kinds = async (person) =>
    (await person.bell()).map(({ kind, by }) => `${kind} ${by}`);
  assert.deepEqual(await kinds(anna), [
    "social_comment teacher",
    "social_comment boris",
  ]);
  assert.deepEqual(await kinds(boris), ["social_mention teacher"]);
  assert.deepEqual(await kinds(teacher), ["social_reply anna"]);

  // Whose post it is may clear up below it; others only after themselves.
  const remove = (person, id) => person.ask("delete-comment", { id });
  assert.equal((await remove(boris, answer.id)).status, 403);
  assert.equal((await remove(anna, first.id)).status, 200);
  assert.equal((await anna.act("post", { id: post.id })).post.comments, 0);
  assert.equal((await remove(teacher, answer.id)).status, 404);
});

test("comments can be edited, reacted to, turned off and found again", async (t) => {
  const { anna, boris, teacher } = await socialFixture(t);
  const post = await anna.publish("Урок");
  const written = [];
  for (let i = 0; i < 13; i++)
    written.push(await boris.comment(post.id, `${i}`));
  const page = await anna.act("comments", { post: post.id });
  assert.deepEqual(
    page.comments.map((c) => c.text),
    ["3", "4", "5", "6", "7", "8", "9", "10", "11", "12"],
  );
  const rest = await anna.act("comments", {
    post: post.id,
    before: page.older,
  });
  assert.deepEqual(
    rest.comments.map((c) => c.text),
    ["0", "1", "2"],
  );
  assert.equal(rest.older, null);
  const answer = await teacher.comment(post.id, "да", {
    parent: written[0].id,
  });
  const focused = await anna.act("comments", {
    post: post.id,
    focus: answer.id,
  });
  assert.equal(focused.comments[0].id, written[0].id);
  assert.deepEqual(focused.focus, { id: answer.id, parent: written[0].id });

  const change = { id: written[0].id, text: "ноль" };
  assert.equal((await anna.ask("edit-comment", change)).status, 403);
  const { comment } = await boris.act("edit-comment", change);
  assert.equal(comment.text, "ноль");
  assert.equal(comment.edited, true);
  await anna.act("react-comment", { id: comment.id, emoji: "😆" });
  const [notice] = await boris.bell();
  assert.deepEqual(
    [notice.kind, notice.title, notice.comment],
    ["social_comment_react", "ноль", comment.id],
  );
  const sticker = await boris.act("comment", {
    post: post.id,
    sticker: "default-0",
  });
  assert.equal(sticker.comment.sticker, "default-0");

  assert.equal(
    (await boris.ask("lock-comments", { id: post.id, locked: true })).status,
    403,
  );
  await anna.act("lock-comments", { id: post.id, locked: true });
  const late = await boris.ask("comment", { post: post.id, text: "ещё" });
  assert.equal(late.status, 403);
  await anna.comment(post.id, "Итог");
});

test("shares lead to the original, but only for those who may see it", async (t) => {
  const { anna, boris, teacher, olga, befriend } = await socialFixture(t);
  await befriend(anna, teacher);
  const original = await anna.publish("Секрет", { audience: "friends" });
  const share = await teacher.publish("Смотрите", { shared: original.id });
  assert.equal(share.shared.text, "Секрет");
  const seen = (await boris.act("feed", { feed: "all" })).posts;
  assert.equal(seen[0].text, "Смотрите");
  assert.equal(seen[0].shared, null);
  assert.equal((await anna.act("post", { id: original.id })).post.shares, 1);
  assert.equal((await anna.bell())[0].kind, "social_share");
  assert.equal(
    (
      await boris.ask("publish", {
        text: "",
        audience: "members",
        shared: original.id,
      })
    ).status,
    404,
  );

  // Sharing a share shares the original.
  const open = await anna.publish("Открыто");
  const once = await boris.publish("", { shared: open.id });
  const twice = await olga.publish("", { shared: once.id });
  assert.equal(twice.shared.id, open.id);
  await boris.act("delete", { id: once.id });
  assert.equal((await anna.act("post", { id: open.id })).post.shares, 1);
  await anna.act("delete", { id: open.id });
  assert.equal((await olga.act("post", { id: twice.id })).post.shared, null);
});

test("feeds have pages, a pinned post, saved ones and none that are hidden", async (t) => {
  const { anna, boris } = await socialFixture(t);
  const posts = [];
  for (let i = 0; i < 9; i++) posts.push(await anna.publish(`a${i}`));
  for (let i = 0; i < 4; i++) posts.push(await boris.publish(`b${i}`));
  const page = await boris.act("feed", { feed: "all" });
  assert.equal(page.posts.length, 10);
  const next = await boris.act("feed", { feed: "all", before: page.older });
  assert.deepEqual(
    next.posts.map((post) => post.text),
    ["a2", "a1", "a0"],
  );
  assert.equal(next.older, null);

  assert.equal((await boris.ask("pin", { id: posts[0].id })).status, 403);
  await anna.act("pin", { id: posts[3].id, pinned: true });
  await anna.act("pin", { id: posts[0].id, pinned: true });
  const wall = await boris.sees("user", { id: anna.id });
  assert.deepEqual(wall.slice(0, 2), ["a0", "a8"]);
  assert.equal(wall.length, 9);

  await boris.act("save", { id: posts[2].id, saved: true });
  assert.deepEqual(await boris.sees("saved"), ["a2"]);
  assert.deepEqual(await anna.sees("saved"), []);
  await boris.act("hide", { id: posts[12].id, hidden: true });
  await boris.act("hide", { id: posts[8].id, hidden: true });
  assert.ok(!(await boris.sees()).includes("a8"));
  assert.ok((await anna.sees()).includes("a8"));
  await boris.act("follow", { id: anna.id, following: false });
  assert.deepEqual(await boris.sees(), ["b2", "b1", "b0"]);
  assert.equal((await boris.sees("user", { id: anna.id })).length, 9);

  // No news about a post whose notifications are off.
  await anna.act("quiet", { id: posts[1].id, quiet: true });
  await boris.comment(posts[1].id, "?");
  assert.deepEqual(await anna.bell(), []);
});
