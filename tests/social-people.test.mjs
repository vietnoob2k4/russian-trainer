import test from "node:test";
import assert from "node:assert/strict";
import { socialFixture } from "./helpers/social-fixture.mjs";

const names = (home, key) =>
  home[key].map((id) => home.people.find((p) => p.id === id).username);

test("friends are asked first and can end it again", async (t) => {
  const { anna, boris } = await socialFixture(t);
  await anna.act("befriend", { id: boris.id });
  await anna.act("befriend", { id: boris.id });
  assert.deepEqual(names(await anna.act("home"), "outgoing"), ["boris"]);
  assert.deepEqual(names(await boris.act("home"), "incoming"), ["anna"]);
  assert.deepEqual(
    (await boris.bell()).map(({ kind, title, user }) => [kind, title, user]),
    [["social_friend_ask", "anna", anna.id]],
  );
  const post = await anna.publish("Для друзей", { audience: "friends" });
  assert.equal((await boris.ask("post", { id: post.id })).status, 404);

  assert.deepEqual(await boris.act("befriend", { id: anna.id }), {
    friends: true,
  });
  assert.equal((await boris.ask("post", { id: post.id })).status, 200);
  assert.equal((await anna.bell())[0].kind, "social_friend_yes");
  assert.deepEqual(names(await anna.act("home"), "friends"), ["boris"]);

  await boris.act("unfriend", { id: anna.id });
  assert.equal((await boris.ask("post", { id: post.id })).status, 404);
  assert.deepEqual((await anna.act("home")).friends, []);
  assert.equal((await anna.ask("befriend", { id: anna.id })).status, 400);
  assert.equal((await anna.ask("befriend", { id: "nobody" })).status, 404);
});

test("two requests at the same moment make a friendship", async (t) => {
  const { anna, boris } = await socialFixture(t);
  await Promise.all([
    anna.act("befriend", { id: boris.id }),
    boris.act("befriend", { id: anna.id }),
  ]);
  assert.deepEqual((await anna.act("home")).friends, [boris.id]);
});

test("people are found once they came, unless they do not want to", async (t) => {
  const { anna, boris, teacher, olga, befriend } = await socialFixture(t);
  const others = async () =>
    (await anna.act("home")).people
      .map((person) => person.username)
      .filter((name) => name !== "anna")
      .sort();
  assert.deepEqual(await others(), []);
  await boris.act("home");
  await teacher.act("home");
  assert.deepEqual(await others(), ["boris", "teacher"]);
  await befriend(anna, teacher);
  await befriend(teacher, boris);
  await befriend(teacher, olga);
  const { people } = await anna.act("home");
  const mutual = (name) => people.find((p) => p.username === name).mutual;
  assert.equal(mutual("boris"), 1);
  assert.equal(mutual("teacher"), 0);
  assert.ok(people.every((person) => !("googleEmail" in person)));

  await boris.act("save-profile", { intro: "Привет!", unlisted: true });
  assert.ok(!(await others()).includes("boris"));
  // Friends still find each other.
  assert.ok(
    (await teacher.act("home")).people.some((p) => p.username === "boris"),
  );
  const { profile } = await anna.act("profile", { id: boris.id });
  assert.equal(profile.intro, "Привет!");
});

test("a wall shows its owner and what the reader may see", async (t) => {
  const { anna, boris, teacher, befriend } = await socialFixture(t);
  await befriend(anna, teacher);
  await befriend(anna, boris);
  await anna.publish("1");
  await anna.publish("2", { audience: "private" });
  const wall = async (person) =>
    (await person.act("profile", { id: anna.id })).profile;
  assert.equal((await wall(boris)).posts, 1);
  assert.equal((await wall(anna)).posts, 2);
  assert.deepEqual(
    (await wall(boris)).friends.toSorted(),
    [boris.id, teacher.id].toSorted(),
  );
  // Nothing of the private profile page gets out.
  for (const field of ["email", "phone", "fullName", "googleEmail", "bio"])
    assert.ok(!(field in (await wall(boris))), field);
  assert.equal(
    (await anna.ask("save-profile", { intro: "x".repeat(201) })).status,
    400,
  );
});

test("a block works in the community and in the chat alike", async (t) => {
  const { anna, boris, teacher, befriend } = await socialFixture(t);
  await befriend(anna, teacher);
  const post = await teacher.publish("Урок");
  const comment = await anna.comment(post.id, "Когда?");
  const own = await anna.publish("Моё");
  await boris.comment(own.id, "+");
  await anna.act("block", { id: teacher.id, blocked: true });
  for (const [person, other] of [
    [anna, teacher],
    [teacher, anna],
  ]) {
    assert.equal((await person.ask("profile", { id: other.id })).status, 404);
    assert.equal((await person.ask("befriend", { id: other.id })).status, 404);
    assert.equal((await person.act("home")).friends.length, 0);
  }
  assert.deepEqual(await anna.sees(), ["Моё"]);
  assert.deepEqual(await teacher.sees(), ["Урок"]);
  assert.deepEqual(
    (await teacher.act("comments", { post: post.id })).comments,
    [],
  );
  assert.equal(
    (await teacher.ask("react-comment", { id: comment.id, emoji: "👍" }))
      .status,
    200,
    "it is still on the teacher's own post",
  );
  assert.equal(
    (await anna.call("send", { with: teacher.id, text: "?" })).status,
    403,
  );
  assert.deepEqual(names(await anna.act("home"), "blocked"), ["teacher"]);
  assert.deepEqual((await teacher.act("home")).blocked, []);

  // Blocked in the chat is blocked here as well.
  await anna.act("block", { id: teacher.id, blocked: false });
  assert.deepEqual(await anna.sees(), ["Моё", "Урок"]);
  await teacher.do("block", { with: anna.id, blocked: true });
  assert.deepEqual(await anna.sees(), ["Моё"]);
});

test("locked accounts disappear with what they wrote", async (t) => {
  const { anna, boris, accounts, adminUser } = await socialFixture(t);
  const post = await anna.publish("Есть");
  await boris.publish("Был");
  await boris.comment(post.id, "Был");
  await accounts.manageUser(
    { action: "update", id: boris.id, roles: ["student"], disabled: true },
    adminUser,
  );
  assert.deepEqual(await anna.sees(), ["Есть"]);
  assert.deepEqual(
    (await anna.act("comments", { post: post.id })).comments,
    [],
  );
  assert.equal((await anna.ask("profile", { id: boris.id })).status, 404);
});

test("moderators see reported posts and decide about them", async (t) => {
  const { admin, anna, boris, teacher, befriend } = await socialFixture(t);
  await befriend(anna, boris);
  const post = await anna.publish("Спам", { audience: "friends" });
  const rude = await boris.comment(post.id, "Грубость");
  assert.equal((await admin.ask("post", { id: post.id })).status, 404);
  assert.equal(
    (await anna.ask("report", { post: post.id, reason: "spam" })).status,
    400,
    "of one's own post",
  );
  assert.equal(
    (await boris.ask("report", { post: post.id, reason: "boring" })).status,
    400,
  );
  await boris.act("report", { post: post.id, reason: "spam", text: "Реклама" });
  await anna.act("report", {
    post: post.id,
    comment: rude.id,
    reason: "abuse",
  });
  assert.equal((await admin.ask("post", { id: post.id })).status, 200);
  assert.equal((await teacher.ask("reports")).status, 403);
  const [first] = await admin.bell();
  assert.equal(first.kind, "social_report");
  assert.equal(first.by, undefined, "who reported stays on the reports page");
  assert.deepEqual(await anna.bell().then((rows) => rows.map((n) => n.kind)), [
    "social_comment",
    "social_friend_yes",
  ]);

  const { reports, people } = await admin.act("reports");
  assert.equal((await admin.act("home")).reports, 2);
  assert.deepEqual(
    reports.map(({ comment, by }) => [
      comment?.text ?? null,
      by.map(({ id, reason, text }) => [
        people.find((p) => p.id === id).username,
        reason,
        text,
      ]),
    ]),
    [
      [null, [["boris", "spam", "Реклама"]]],
      ["Грубость", [["anna", "abuse", ""]]],
    ],
  );

  const about = { post: post.id, comment: rude.id };
  assert.equal(
    (await teacher.ask("close-report", { post: post.id })).status,
    403,
  );
  await admin.act("close-report", { ...about, remove: true });
  assert.equal((await boris.bell())[0].kind, "social_removed");
  await admin.act("close-report", { post: post.id });
  // Kept: moderators no longer have a reason to read it.
  assert.equal((await admin.ask("post", { id: post.id })).status, 404);
  assert.equal((await boris.act("post", { id: post.id })).post.comments, 0);
  assert.deepEqual((await admin.act("reports")).reports, []);

  // A reported comment that goes takes its report along.
  const again = await boris.comment(post.id, "Опять");
  await anna.act("report", {
    post: post.id,
    comment: again.id,
    reason: "spam",
  });
  assert.equal((await admin.act("home")).reports, 1);
  await boris.act("delete-comment", { id: again.id });
  assert.equal((await admin.act("home")).reports, 0);
  assert.equal((await admin.ask("post", { id: post.id })).status, 404);
});
