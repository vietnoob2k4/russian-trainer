import test from "node:test";
import assert from "node:assert/strict";
import { chatFixture } from "./helpers/chat-fixture.mjs";

const status = async (answer) => (await answer).status;

test("a teacher brings students together in a group", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris } = f;
  const live = await boris.listen();
  const id = await f.createGroup("Lớp A1");
  const created = await live.next("message");
  assert.equal(created.with, id);
  assert.deepEqual(created.message.event, { type: "created" });

  const group = await anna.person(id);
  assert.equal(group.kind, "group");
  assert.equal(group.username, "Lớp A1");
  assert.equal(group.canSend, true);
  assert.deepEqual(group.members.map((m) => m.username).sort(), [
    "anna",
    "boris",
    "teacher",
  ]);
  assert.deepEqual(group.admins, [teacher.id]);
  assert.equal(group.conversation.unread, 1);

  // Students reach each other here, though not in private.
  const sent = await anna.say(id, "Привет всем");
  const received = await live.next("message");
  assert.equal(received.with, id);
  assert.deepEqual(received.message.id, sent.id);
  assert.equal(
    await status(anna.call("send", { with: boris.id, text: "?" })),
    403,
  );
  assert.deepEqual(await boris.texts(id), ["", "Привет всем"]);
  const after = await boris.person(id);
  assert.equal(after.conversation.unread, 2);
  assert.equal(after.conversation.lastMessage.from, anna.id);
  assert.equal((await anna.person(id)).conversation.unread, 0);
});

test("groups without a name go by the people in them", async (t) => {
  const f = await chatFixture(t);
  const id = await f.createGroup("");
  assert.equal((await f.anna.person(id)).username, "teacher, boris");
  assert.equal((await f.teacher.person(id)).username, "anna, boris");
  await f.teacher.do("nickname", {
    with: id,
    member: f.anna.id,
    name: "Аня",
  });
  assert.equal((await f.teacher.person(id)).username, "Аня, boris");
});

test("people are added by those who may write to them", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris, olga } = f;
  const create = (who, members) =>
    status(who.call("group-create", { name: "x", members }));
  assert.equal(await create(anna, [boris.id]), 403);
  assert.equal(await create(anna, [teacher.id, boris.id]), 403);
  assert.equal(await create(anna, ["missing"]), 403);
  assert.equal(await create(anna, [anna.id]), 403);
  assert.equal(await create(anna, [teacher.id]), 200);
  for (const members of [undefined, [], "x", [{ $ne: 1 }], [null]])
    assert.equal(await create(teacher, members), 400);
  assert.equal(
    await status(
      teacher.call("group-create", {
        name: "x".repeat(61),
        members: [anna.id],
      }),
    ),
    400,
  );

  const id = await f.createGroup("A1", ["anna"]);
  const add = (who, members) =>
    status(who.call("group-add", { with: id, members }));
  assert.equal(await add(anna, [boris.id]), 403);
  assert.equal(await add(teacher, [anna.id]), 409);
  assert.equal(await add(olga, [olga.id]), 404);
  await anna.say(id, "До Бориса");
  assert.equal(await add(teacher, [boris.id, anna.id]), 200);
  const last = (await boris.do("messages", { with: id })).messages.at(-1);
  assert.deepEqual(last.event, { type: "added", targets: [boris.id] });
  assert.equal((await boris.person(id)).conversation.unread, 1);
  // Newcomers can read what was written before.
  assert.ok((await boris.texts(id)).includes("До Бориса"));
});

test("only members get anywhere near a group", async (t) => {
  const f = await chatFixture(t);
  const { admin, olga, anna } = f;
  const id = await f.createGroup();
  const message = await anna.say(id, "Секрет");
  const live = await admin.listen();
  assert.equal(await admin.person(id), undefined);
  const attempts = {
    messages: {},
    send: { text: "x" },
    read: {},
    edit: { id: message.id, text: "x" },
    unsend: { id: message.id },
    hide: { id: message.id },
    react: { id: message.id, emoji: "👍" },
    forward: { id: message.id, to: [olga.id] },
    pin: { id: message.id, pinned: true },
    pins: {},
    search: { text: "Секрет" },
    media: { kind: "links" },
    mute: { minutes: 15 },
    clear: {},
    theme: { theme: "ocean" },
    typing: {},
    "group-add": { members: [olga.id] },
    "group-remove": { member: anna.id },
    "group-admin": { member: anna.id, admin: true },
    "group-name": { name: "x" },
    "group-photo": { photo: null },
    "call-decline": {},
    "call-leave": {},
  };
  // The system's administrator has no way in either.
  for (const [action, body] of Object.entries(attempts))
    assert.equal(
      await status(admin.call(action, { with: id, ...body })),
      404,
      action,
    );
  assert.deepEqual((await admin.do("search", { text: "Секрет" })).results, []);
  // The stored key of a conversation is not accepted as its name.
  await anna.say(f.teacher.id, "Личное");
  assert.equal(
    await status(
      admin.call("messages", { with: `${anna.id}:${f.teacher.id}` }),
    ),
    400,
  );
  assert.deepEqual(
    (await live.drain()).filter(({ type }) => type !== "presence"),
    [],
  );
});

test("group admins manage the members", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris } = f;
  const id = await f.createGroup();
  const admin = (who, member, isAdmin) =>
    status(
      who.call("group-admin", { with: id, member: member.id, admin: isAdmin }),
    );
  const remove = (who, member) =>
    status(who.call("group-remove", { with: id, member: member.id }));
  assert.equal(await remove(anna, boris), 403);
  assert.equal(await admin(anna, anna, true), 403);
  assert.equal(await admin(teacher, teacher, false), 409);
  assert.equal(await admin(teacher, f.olga, true), 404);
  assert.equal(await admin(teacher, anna, true), 200);
  assert.deepEqual((await boris.person(id)).admins, [teacher.id, anna.id]);

  const live = await boris.listen();
  assert.equal(await remove(anna, boris), 200);
  await live.next("people");
  assert.equal(await boris.person(id), undefined);
  assert.equal(await status(boris.call("messages", { with: id })), 404);
  await live.drain();
  await anna.say(id, "Без Бориса");
  assert.deepEqual(await live.drain(), []);
  // What he wrote stays, and his name with it.
  assert.equal((await anna.person(id)).names[boris.id], "boris");
  const { event } = (await anna.do("messages", { with: id })).messages.find(
    (message) => message.event?.type === "removed",
  );
  assert.deepEqual(event.targets, [boris.id]);
});

test("a group needs staff to stay open", async (t) => {
  const f = await chatFixture(t);
  const { teacher, olga, anna, boris } = f;
  const id = await f.createGroup("A1", ["anna", "boris", "olga"]);
  const leave = (who) => who.do("group-remove", { with: id, member: who.id });
  await leave(teacher);
  // Without an admin the group goes to a teacher, not to the first student.
  assert.deepEqual((await anna.person(id)).admins, [olga.id]);
  await anna.say(id, "Ещё можно");
  await leave(olga);
  const group = await anna.person(id);
  assert.equal(group.canSend, false);
  assert.deepEqual(group.admins, [anna.id]);
  const refused = await anna.call("send", { with: id, text: "?" });
  assert.equal(refused.status, 403);
  assert.ok((await anna.texts(id)).includes("Ещё можно"));
  assert.equal(await status(anna.call("typing", { with: id })), 200);

  // The last one out leaves nothing behind.
  await leave(anna);
  await leave(boris);
  for (const name of ["chat_messages", "chat_conversations"])
    assert.deepEqual(await f.db.collection(name).find({}).toArray(), []);
});

test("name, nicknames, theme and emoji are shared", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris } = f;
  const id = await f.createGroup();
  await anna.do("group-name", { with: id, name: "  Русский клуб  " });
  await anna.do("nickname", { with: id, member: boris.id, name: "Боря" });
  await anna.do("theme", { with: id, theme: "ocean" });
  await anna.do("emoji", { with: id, emoji: "🐻" });
  const group = await teacher.person(id);
  assert.equal(group.username, "Русский клуб");
  assert.deepEqual(group.nicknames, { [boris.id]: "Боря" });
  assert.equal(group.theme, "ocean");
  assert.equal(group.emoji, "🐻");
  const events = (await teacher.do("messages", { with: id })).messages.map(
    (message) => message.event?.type,
  );
  assert.deepEqual(events, ["created", "name", "nickname", "theme", "emoji"]);
  await anna.do("nickname", { with: id, member: boris.id, name: "" });
  assert.deepEqual((await teacher.person(id)).nicknames, {});
  for (const [action, body] of [
    ["theme", { theme: "nope" }],
    ["emoji", { emoji: "not an emoji" }],
    ["emoji", { emoji: "👍👍" }],
    ["nickname", { member: boris.id, name: "x".repeat(41) }],
  ])
    assert.equal(
      await status(anna.call(action, { with: id, ...body })),
      400,
      action,
    );
  // Only an admin decides that everyone's messages disappear.
  const ttl = (who, seconds) => status(who.call("ttl", { with: id, seconds }));
  assert.equal(await ttl(anna, 86400), 403);
  assert.equal(await ttl(teacher, 5), 400);
  assert.equal(await ttl(teacher, 86400), 200);
});
