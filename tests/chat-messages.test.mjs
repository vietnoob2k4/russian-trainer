import test from "node:test";
import assert from "node:assert/strict";
import { chatFixture } from "./helpers/chat-fixture.mjs";

const MINUTE = 60000;
const status = async (answer) => (await answer).status;
const png = Buffer.concat([
  Buffer.from("89504e470d0a1a0a", "hex"),
  Buffer.alloc(40, 1),
]);

test("taking a message back removes every trace of it", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna } = f;
  const { file } = (await anna.upload(png, { name: "a.png" })).body;
  const secret = await anna.say(teacher.id, "Пароль 1234", {
    files: [file.id],
  });
  const reply = await teacher.say(anna.id, "Что это?", { replyTo: secret.id });
  assert.equal(reply.replyTo.text, "Пароль 1234");
  assert.equal(reply.replyTo.picture, file.id);
  await teacher.do("pin", { with: anna.id, id: secret.id, pinned: true });
  await teacher.do("react", { with: anna.id, id: secret.id, emoji: "😮" });
  const last = await anna.say(teacher.id, "Пароль 1234 ещё раз");

  assert.equal(
    await status(teacher.call("unsend", { with: anna.id, id: secret.id })),
    403,
  );
  const live = await teacher.listen();
  for (const { id } of [secret, last])
    await anna.do("unsend", { with: teacher.id, id });
  const { message } = await live.next("update");
  assert.equal(message.id, secret.id);
  assert.equal(message.unsent, true);
  assert.equal(message.text, "");
  const stored = [];
  for (const name of ["chat_messages", "chat_conversations", "chat_files"])
    stored.push(...(await f.db.collection(name).find({}).toArray()));
  assert.ok(!JSON.stringify(stored).includes("1234"));
  assert.ok(!JSON.stringify(stored).includes(file.id));
  const person = await teacher.person(anna.id);
  assert.deepEqual(person.pins, []);
  assert.equal(person.conversation.lastMessage.kind, "unsent");
  const [, answer] = (await teacher.do("messages", { with: anna.id })).messages;
  assert.equal(answer.replyTo.kind, "unsent");
  assert.equal((await teacher.fetch(`/api/chat/files/${file.id}`)).status, 404);
  // What is gone cannot be used any more.
  for (const [action, body] of [
    ["react", { emoji: "👍" }],
    ["edit", { text: "x" }],
    ["pin", { pinned: true }],
    ["forward", { to: [teacher.id] }],
  ])
    assert.notEqual(
      await status(
        anna.call(action, { with: teacher.id, id: secret.id, ...body }),
      ),
      200,
      action,
    );
});

test("own messages can be corrected for a quarter of an hour", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, clock } = f;
  const message = await anna.say(teacher.id, "Превет");
  await teacher.say(anna.id, "?", { replyTo: message.id });
  const edit = (who, other, text) =>
    who.call("edit", { with: other.id, id: message.id, text });
  assert.equal(await status(edit(teacher, anna, "x")), 409);
  assert.equal(await status(edit(anna, teacher, "  ")), 400);
  const live = await teacher.listen();
  const edited = (await edit(anna, teacher, "Привет")).body.message;
  assert.equal(edited.text, "Привет");
  assert.equal(edited.edited, true);
  assert.equal((await live.next("update")).message.text, "Привет");
  const { messages } = await teacher.do("messages", { with: anna.id });
  assert.equal(messages[1].replyTo.text, "Привет");
  clock.now += 16 * MINUTE;
  assert.equal(await status(edit(anna, teacher, "Поздно")), 409);
});

test("reactions: one per person, replaced or removed", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna } = f;
  const { id } = await anna.say(teacher.id, "Сдала!");
  const react = (who, other, emoji) =>
    who.call("react", { with: other.id, id, emoji });
  await react(teacher, anna, "❤️");
  await react(anna, teacher, "👍");
  let { message } = (await react(teacher, anna, "😆")).body;
  assert.deepEqual(message.reactions, { [teacher.id]: "😆", [anna.id]: "👍" });
  ({ message } = (await react(teacher, anna, null)).body);
  assert.deepEqual(message.reactions, { [anna.id]: "👍" });
  for (const emoji of [undefined, "", "a", "👍👍", { $ne: 1 }, "<b>"])
    assert.equal(await status(react(anna, teacher, emoji)), 400);
});

test("removing and clearing only concern oneself", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna } = f;
  await anna.say(teacher.id, "один");
  const second = await anna.say(teacher.id, "два");
  const live = await anna.listen();
  await anna.do("hide", { with: teacher.id, id: second.id });
  assert.equal((await live.next("removed")).id, second.id);
  assert.deepEqual(await anna.texts(teacher.id), ["один"]);
  assert.deepEqual(await teacher.texts(anna.id), ["один", "два"]);
  const { lastMessage } = (await anna.person(teacher.id)).conversation;
  assert.deepEqual([lastMessage.kind, lastMessage.text], ["hidden", ""]);

  await anna.do("clear", { with: teacher.id });
  assert.equal((await anna.person(teacher.id)).conversation, null);
  assert.deepEqual(await anna.texts(teacher.id), []);
  assert.deepEqual((await anna.do("search", { text: "один" })).results, []);
  assert.equal((await teacher.texts(anna.id)).length, 2);
  // It comes back with the next message, without the old ones.
  await teacher.say(anna.id, "три");
  assert.deepEqual(await anna.texts(teacher.id), ["три"]);
  assert.equal((await anna.person(teacher.id)).conversation.unread, 1);
});

test("forwarding copies the content to people one may write to", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris, olga, admin } = f;
  const { file } = (await anna.upload(png, { name: "a.png" })).body;
  const original = await anna.say(teacher.id, "Смотри", { files: [file.id] });
  const group = await f.createGroup("A1", ["boris"]);
  const forward = (who, from, to) =>
    who.call("forward", { with: from.id, id: original.id, to });
  assert.equal(await status(forward(anna, teacher, [boris.id])), 403);
  assert.equal(await status(forward(boris, teacher, [teacher.id])), 404);
  assert.equal(await status(forward(teacher, anna, [])), 400);
  assert.equal(await status(forward(teacher, anna, [olga.id, group])), 200);
  const copy = (await boris.do("messages", { with: group })).messages.at(-1);
  assert.equal(copy.forwarded, true);
  assert.equal(copy.from, teacher.id);
  assert.equal(copy.text, "Смотри");
  // The copies keep the file after the original is gone.
  const open = (who) => status(who.fetch(`/api/chat/files/${file.id}`));
  await anna.do("unsend", { with: teacher.id, id: original.id });
  assert.deepEqual(
    [await open(boris), await open(olga), await open(anna), await open(admin)],
    [200, 200, 404, 404],
  );
});

test("polls count one vote or several per person", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris } = f;
  const id = await f.createGroup();
  const ask = (poll) => teacher.call("send", { with: id, poll });
  const { message } = (
    await ask({ question: "Когда урок?", options: ["Среда", " Пятница "] })
  ).body;
  const [wednesday, friday] = message.poll.options.map((option) => option.id);
  assert.equal(message.poll.options[1].text, "Пятница");
  const vote = (who, options) =>
    who.call("vote", { with: id, id: message.id, options });
  await vote(anna, [wednesday]);
  await vote(anna, [friday]);
  const { poll } = (await vote(boris, [friday])).body.message;
  assert.deepEqual(poll.votes, { [anna.id]: [friday], [boris.id]: [friday] });
  assert.equal(await status(vote(anna, [wednesday, friday])), 400);
  assert.equal(await status(vote(anna, ["0000"])), 400);
  assert.deepEqual((await vote(anna, [])).body.message.poll.votes, {
    [boris.id]: [friday],
  });
  const add = (text) =>
    anna.call("poll-option", { with: id, id: message.id, text });
  assert.equal((await add("Суббота")).body.message.poll.options.length, 3);
  assert.equal(await status(add("Суббота")), 409);
  for (const poll of [
    {},
    { question: "?", options: ["a"] },
    { question: "?", options: ["a", "a "] },
    { question: "", options: ["a", "b"] },
    { question: "?", options: Array.from({ length: 13 }, (_, i) => `${i}`) },
    { question: "?", options: ["a", { $ne: 1 }] },
  ])
    assert.equal(await status(ask(poll)), 400, JSON.stringify(poll));
});

test("mentions are recognised by whole names", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris } = f;
  const id = await f.createGroup();
  const mentioned = async (text) =>
    (await teacher.say(id, text)).mentions || [];
  assert.deepEqual(await mentioned("@anna, проверь"), [anna.id]);
  assert.deepEqual(await mentioned("Спасибо @boris."), [boris.id]);
  assert.deepEqual(await mentioned("@all завтра урок"), ["all"]);
  assert.deepEqual(await mentioned("mail@anna.ru @annabel @anna.b"), []);
  assert.deepEqual((await teacher.say(anna.id, "@anna")).mentions, undefined);
});

test("search and media stay within one's own conversations", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris } = f;
  const group = await f.createGroup();
  await anna.say(teacher.id, "Правило 50% (важно)");
  await boris.say(teacher.id, "правило 50% у меня");
  await boris.say(group, "Ссылка: https://example.com/a");
  const find = async (who, body) =>
    (await who.do("search", body)).results.map((r) => [r.with, r.message.text]);
  assert.deepEqual(await find(anna, { text: "ПРАВИЛО 50% (" }), [
    [teacher.id, "Правило 50% (важно)"],
  ]);
  assert.deepEqual(await find(anna, { text: ".*" }), []);
  assert.equal((await find(teacher, { text: "правило" })).length, 2);
  assert.deepEqual(
    (await find(teacher, { with: boris.id, text: "правило" })).length,
    1,
  );
  assert.deepEqual(await find(anna, { text: "ссылка" }), [
    [group, "Ссылка: https://example.com/a"],
  ]);
  assert.equal(await status(anna.call("search", { text: " " })), 400);
  // Accents and stress marks need not be typed.
  await anna.say(teacher.id, "Матрёшка: сло\u0301во, Ảnh đẹp");
  const finds = async (text) => (await find(anna, { text })).length;
  for (const text of ["матрешка", "МАТРЁШКА", "слово", "anh dep", "ảnh"])
    assert.equal(await finds(text), 1, text);
  assert.equal(await finds("ánh"), 0);

  const { file } = (await anna.upload(png, { name: "a.png" })).body;
  await anna.say(group, "", { files: [file.id] });
  const media = async (kind) =>
    (await boris.do("media", { with: group, kind })).messages.length;
  assert.deepEqual(
    [await media("media"), await media("files"), await media("links")],
    [1, 0, 1],
  );
});

test("pages lead in both directions from any message", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, clock } = f;
  const sent = [];
  for (let i = 0; i < 70; i++) {
    if (i % 25 === 0) clock.now += 2 * MINUTE;
    sent.push(await anna.say(teacher.id, `m${i}`));
  }
  const numbers = async (range) => {
    const page = await teacher.do("messages", { with: anna.id, ...range });
    const texts = page.messages.map((message) => message.text);
    return [texts[0], texts.at(-1), texts.length, page.hasMore, page.hasNewer];
  };
  assert.deepEqual(await numbers({}), ["m40", "m69", 30, true, undefined]);
  assert.deepEqual(await numbers({ before: sent[10].id }), [
    "m0",
    "m9",
    10,
    false,
    undefined,
  ]);
  assert.deepEqual(await numbers({ around: sent[35].id }), [
    "m21",
    "m50",
    30,
    true,
    true,
  ]);
  assert.deepEqual(await numbers({ after: sent[50].id }), [
    "m51",
    "m69",
    19,
    undefined,
    false,
  ]);
  for (const before of [5, "x".repeat(41), "a b", { $gt: "" }])
    assert.equal(
      await status(teacher.call("messages", { with: anna.id, before })),
      400,
    );
});

test("muting, pinning and archiving are one's own business", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, clock } = f;
  await anna.say(teacher.id, "Привет");
  const about = async (who, other) => {
    const { muted, pinned, archived } = await who.person(other.id);
    return [muted > 0, pinned, archived];
  };
  const own = { with: anna.id };
  await teacher.do("mute", { ...own, minutes: 60 });
  await teacher.do("pin-chat", { ...own, pinned: true });
  await teacher.do("archive", { ...own, archived: true });
  assert.deepEqual(await about(teacher, anna), [true, true, true]);
  assert.deepEqual(await about(anna, teacher), [false, false, false]);
  clock.now += 61 * MINUTE;
  await anna.say(teacher.id, "Ответьте");
  // The mute ran out, and the new message took it out of the archive.
  assert.deepEqual(await about(teacher, anna), [false, true, false]);
  await teacher.do("mute", { ...own, minutes: -1 });
  clock.now += 1000 * 24 * 60 * MINUTE;
  assert.deepEqual((await about(teacher, anna))[0], true);
  assert.equal(await status(teacher.call("mute", { ...own, minutes: 7 })), 400);

  await teacher.do("read", own);
  await teacher.do("mark-unread", own);
  assert.equal((await teacher.person(anna.id)).conversation.unread, 1);
});

test("blocking closes a private conversation for both", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna } = f;
  await anna.say(teacher.id, "Привет");
  const [annaLive, teacherLive] = [await anna.listen(), await teacher.listen()];
  assert.equal((await anna.person(teacher.id)).online, true);
  await anna.do("block", { with: teacher.id, blocked: true });
  for (const [who, other] of [
    [anna, teacher],
    [teacher, anna],
  ]) {
    const person = await who.person(other.id);
    assert.equal(person.canSend, false);
    assert.equal(person.online, false);
    assert.equal(person.activeAt, null);
    assert.equal(person.blocked, who === anna);
    assert.equal(
      await status(who.call("send", { with: other.id, text: "x" })),
      403,
    );
    assert.equal(
      await status(who.call("call-start", { with: other.id, client: "x" })),
      409,
    );
  }
  await teacherLive.drain();
  annaLive.close();
  assert.deepEqual(await teacherLive.drain(), []);
  await anna.do("block", { with: teacher.id, blocked: false });
  await teacher.say(anna.id, "Мир");
  // Only the one who blocked can lift it.
  await anna.do("block", { with: teacher.id, blocked: true });
  await teacher.do("block", { with: anna.id, blocked: false });
  assert.equal((await teacher.person(anna.id)).canSend, false);
});

test("messages can delete themselves", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, clock } = f;
  await anna.say(teacher.id, "Останется");
  await anna.do("ttl", { with: teacher.id, seconds: 86400 });
  const { file } = (await anna.upload(png, { name: "a.png" })).body;
  const short = await anna.say(teacher.id, "Исчезнет", { files: [file.id] });
  assert.equal(
    new Date(short.expiresAt).getTime(),
    clock.now + 24 * 60 * MINUTE,
  );
  const [stored] = await f.db.collection("chat_files").find({}).toArray();
  assert.equal(stored.expiresAt.getTime(), clock.now + 24 * 60 * MINUTE);
  clock.now += 24 * 60 * MINUTE + 1;
  assert.deepEqual(await teacher.texts(anna.id), ["Останется", ""]);
  const { lastMessage } = (await teacher.person(anna.id)).conversation;
  assert.deepEqual([lastMessage.kind, lastMessage.text], ["expired", ""]);
});

test("others learn who is typing and what has been read", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris } = f;
  const id = await f.createGroup();
  const message = await teacher.say(id, "Читаем");
  const [live, own] = [await teacher.listen(), await anna.listen()];
  await anna.do("typing", { with: id });
  assert.deepEqual(await live.next("typing"), {
    type: "typing",
    with: id,
    by: anna.id,
  });
  await anna.do("read", { with: id });
  assert.deepEqual(await live.next("seen"), {
    type: "seen",
    with: id,
    by: anna.id,
    id: message.id,
  });
  // Her other tabs hear that it is read; reading twice is no news.
  await own.next("read");
  assert.ok(!(await own.drain()).some(({ type }) => type === "typing"));
  await anna.do("read", { with: id });
  assert.deepEqual(await live.drain(), []);
  const { seen } = (await teacher.person(id)).conversation;
  assert.equal(seen[anna.id], message.id);
  assert.notEqual(seen[boris.id], message.id);
});

test("being active is shown to contacts, and only if wanted", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris, clock } = f;
  const id = await f.createGroup();
  const live = await teacher.listen();
  const tab = await anna.listen({ hidden: true });
  assert.equal((await teacher.person(anna.id)).online, false);
  tab.socket.emit("visible", true);
  assert.equal((await live.next("presence")).online, true);
  const inGroup = async (who) =>
    (await who.person(id)).members.find((m) => m.id === anna.id).online;
  assert.equal(await inGroup(teacher), true);
  // Sharing a group does not show students to each other.
  assert.equal(await inGroup(boris), false);
  clock.now += 7 * MINUTE;
  tab.socket.emit("visible", false);
  const { type, ...left } = await live.next("presence");
  assert.deepEqual(left, { id: anna.id, online: false, activeAt: clock.now });
  assert.equal((await teacher.person(anna.id)).activeAt, clock.now);

  tab.socket.emit("visible", true);
  await live.next("presence");
  await anna.do("status", { invisible: true });
  assert.equal((await live.next("presence")).activeAt, null);
  const hidden = await teacher.person(anna.id);
  assert.deepEqual([hidden.online, hidden.activeAt], [false, null]);
  // Whoever hides does not see others either.
  assert.equal((await anna.person(teacher.id)).online, false);
  assert.equal((await anna.do("people")).me.invisible, true);
  await anna.do("status", { invisible: false });
  assert.equal((await live.next("presence")).online, true);
});

test("stickers and places are checked", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna } = f;
  const send = (body) => anna.call("send", { with: teacher.id, ...body });
  assert.equal(
    (await send({ sticker: "tet-3" })).body.message.sticker,
    "tet-3",
  );
  assert.deepEqual(
    (await send({ place: { lat: 21.0277644, lng: 105.8341598 } })).body.message
      .place,
    { lat: 21.027764, lng: 105.83416 },
  );
  for (const body of [
    { sticker: "../x" },
    { place: { lat: 91, lng: 0 } },
    { place: { lat: "1", lng: 2 } },
    { place: null },
    { text: "x", replyTo: { $ne: 1 } },
    { text: "x", files: ["../../etc"] },
    { text: "x", files: [["0123456789abcdef0123456789abcdef"]] },
    { text: "x", files: "abc" },
  ])
    assert.equal(await status(send(body)), 400, JSON.stringify(body));
  assert.equal(await status(send({ text: "x", replyTo: "missing" })), 404);
});
