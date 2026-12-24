import test from "node:test";
import assert from "node:assert/strict";
import { socialFixture } from "./helpers/social-fixture.mjs";

const DAY = 24 * 60 * 60 * 1000;

test("a post in a message shows only to those who may see it", async (t) => {
  const { anna, boris, teacher, olga, befriend, createGroup } =
    await socialFixture(t);
  await befriend(anna, teacher);
  const post = await anna.publish("Фото с урока", { audience: "friends" });
  const shared = { kind: "post", id: post.id };
  const group = await createGroup("A1", ["boris"]);
  // Boris cannot pass on what he cannot see.
  const stolen = await boris.call("send", { with: group, text: "", shared });
  assert.equal(stolen.status, 404);
  const message = await teacher.say(group, "", { shared });
  assert.deepEqual(message.shared, shared);
  const [last] = (await boris.do("messages", { with: group })).messages.slice(
    -1,
  );
  assert.deepEqual(last.shared, shared);
  assert.equal((await boris.ask("card", shared)).status, 404);
  assert.equal((await teacher.act("card", shared)).post.text, "Фото с урока");
  assert.equal(
    (await boris.person(group)).conversation.lastMessage.kind,
    "shared",
  );

  // Forwarding passes on the reference, never the content.
  await teacher.do("forward", { with: group, id: message.id, to: [olga.id] });
  const [copy] = (await olga.do("messages", { with: teacher.id })).messages;
  assert.deepEqual([copy.shared, copy.forwarded], [shared, true]);
  assert.equal((await olga.ask("card", shared)).status, 404);
  assert.equal(
    (await teacher.call("send", { with: olga.id, shared: { kind: "x" } }))
      .status,
    400,
  );
  assert.equal(
    (await teacher.call("send", { with: olga.id, text: "" })).status,
    400,
  );
});

test("stories last a day and tell their author who saw them", async (t) => {
  const { anna, boris, teacher, visitor, befriend, clock } =
    await socialFixture(t);
  await befriend(anna, teacher);
  const add = (person, text, audience) =>
    person.act("story-add", { text, audience, background: "ocean" });
  const { story } = await add(anna, "Для друзей", "friends");
  await add(anna, "Для всех", "members");
  const texts = async (person) =>
    (await person.act("stories")).stories.map((s) => s.text);
  assert.deepEqual(await texts(anna), ["Для друзей", "Для всех"]);
  assert.deepEqual(await texts(teacher), ["Для друзей", "Для всех"]);
  assert.deepEqual(await texts(boris), ["Для всех"]);
  assert.equal((await boris.ask("story-seen", { id: story.id })).status, 404);
  assert.equal((await visitor.ask("stories")).status, 401);

  await teacher.act("story-seen", { id: story.id });
  await teacher.act("story-react", { id: story.id, emoji: "❤️" });
  const seen = (await teacher.act("stories")).stories[0];
  assert.deepEqual(
    [seen.seen, seen.reaction, seen.views],
    [true, "❤️", undefined],
  );
  assert.deepEqual((await anna.act("stories")).stories[0].views, [
    { by: teacher.id, emoji: "❤️" },
  ]);
  assert.equal((await anna.bell())[0].kind, "social_story_react");

  // An answer to a story is a message.
  const shared = { kind: "story", id: story.id };
  const message = await teacher.say(anna.id, "Красиво!", { shared });
  assert.deepEqual(message.shared, shared);
  assert.equal((await anna.act("card", shared)).story.text, "Для друзей");

  assert.equal(
    (await teacher.ask("story-delete", { id: story.id })).status,
    403,
  );
  await anna.act("story-delete", { id: story.id });
  assert.deepEqual(await texts(teacher), ["Для всех"]);
  clock.now += DAY + 1;
  assert.deepEqual(await texts(anna), []);
  assert.equal((await anna.ask("card", shared)).status, 404);
});

test("pictures open for those who see what they belong to", async (t) => {
  const { anna, boris, teacher, visitor, befriend } = await socialFixture(t);
  await befriend(anna, teacher);
  const add = async (person = anna) => (await person.picture()).body.file.id;
  const open = async (person, id) =>
    (await person.fetch(`/api/social/files/${id}`)).status;

  const loose = await add();
  assert.equal(await open(anna, loose), 200);
  assert.equal(await open(teacher, loose), 404, "not posted yet");

  const [mine, secret] = [await add(), await add()];
  const post = await anna.publish("", { files: [mine], audience: "public" });
  const hidden = await anna.publish("", {
    files: [secret],
    audience: "friends",
  });
  assert.equal(post.files[0].kind, "image");
  assert.deepEqual(
    [await open(visitor, mine), await open(boris, mine)],
    [200, 200],
  );
  assert.deepEqual(
    [
      await open(teacher, secret),
      await open(boris, secret),
      await open(visitor, secret),
    ],
    [200, 404, 404],
  );
  // Someone else's upload, or one that is used already, cannot be posted.
  for (const id of [mine, await add(boris)]) {
    const answer = await anna.ask("publish", {
      text: "",
      files: [id],
      audience: "members",
    });
    assert.equal(answer.status, 404);
  }

  const inComment = await add(teacher);
  await teacher.comment(post.id, "", { files: [inComment] });
  assert.equal(await open(boris, inComment), 200);
  assert.equal(await open(visitor, inComment), 404, "comments need an account");

  const cover = await add();
  await anna.act("save-profile", { intro: "", cover });
  assert.equal(await open(boris, cover), 200);
  await anna.act("save-profile", { intro: "x" });
  assert.equal((await anna.act("home")).me.cover, cover);
  await anna.act("save-profile", { intro: "x", cover: null });
  assert.equal(await open(anna, cover), 404);

  await anna.act("delete", { id: post.id });
  assert.equal(await open(anna, mine), 404);
  assert.equal(await open(teacher, inComment), 404);
  await anna.act("delete", { id: hidden.id });
  assert.equal(await open(anna, secret), 404);
});

test("only pictures and videos are taken, within everyone's share", async (t) => {
  const { anna, boris, visitor } = await socialFixture(t, { socialBytes: 400 });
  const image = (size) =>
    Buffer.concat([
      Buffer.from("89504e470d0a1a0a", "hex"),
      Buffer.alloc(size - 8),
    ]);
  assert.equal((await anna.picture(Buffer.from("%PDF-1.7 ..."))).status, 400);
  assert.equal((await anna.picture(image(80), { name: "a.exe" })).status, 400);
  assert.equal((await visitor.picture(image(80))).status, 401);
  assert.equal((await anna.picture(image(80))).status, 200);
  const more = await anna.picture(image(80));
  assert.equal(more.status, 507);
  assert.match(more.body.error, /của bạn/);
  assert.equal((await boris.picture(image(80))).status, 200);
});

test("those who are there learn at once what happened", async (t) => {
  const { anna, boris, teacher, olga, befriend } = await socialFixture(t);
  await befriend(anna, teacher);
  const [tabs, outside, stranger] = await Promise.all([
    teacher.listen(),
    boris.listen(),
    olga.listen(),
  ]);
  const post = await anna.publish("Новость", { audience: "friends" });
  const isAbout = (what) => (event) => event.what === what;
  assert.equal((await tabs.next("social", isAbout("post"))).id, post.id);

  await teacher.act("react", { id: post.id, emoji: "👍" });
  const { post: counts, people } = await tabs.next(
    "social",
    isAbout("changed"),
  );
  assert.deepEqual(counts.reactions, { [teacher.id]: "👍" });
  assert.equal(people[0].username, "teacher");
  await anna.comment(post.id, "Ура");
  const { comment } = await tabs.next("social", isAbout("comment"));
  assert.equal(comment.text, "Ура");
  await anna.act("delete-comment", { id: comment.id });
  assert.equal(
    (await tabs.next("social", isAbout("comment-removed"))).id,
    comment.id,
  );
  await anna.act("edit", { id: post.id, text: "Новости" });
  await tabs.next("social", isAbout("edited"));
  await anna.act("delete", { id: post.id });
  await tabs.next("social", isAbout("removed"));

  // Nothing about it reaches people who cannot see it.
  for (const listener of [outside, stranger])
    assert.deepEqual(
      (await listener.drain()).filter((event) => event.type === "social"),
      [],
    );
  await boris.act("block", { id: teacher.id, blocked: true });
  await tabs.drain();
  await boris.publish("Для всех");
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.deepEqual(
    (await tabs.drain()).filter((event) => event.type === "social"),
    [],
  );
  assert.equal((await stranger.next("social")).what, "post");
});
