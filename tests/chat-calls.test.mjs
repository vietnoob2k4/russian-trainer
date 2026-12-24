import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { createCalls } from "../src/lib/server/chat/chat-calls.mjs";
import { chatFixture } from "./helpers/chat-fixture.mjs";

const lastCall = async (who, other) =>
  (await who.do("messages", { with: other })).messages.findLast((m) => m.call)
    .call;

test("a call between two people", async (t) => {
  const f = await chatFixture(t, {
    env: {
      TURN_URLS: "turn:turn.example.com, turns:turn.example.com",
      TURN_USERNAME: "u",
      TURN_CREDENTIAL: "c",
    },
  });
  const { teacher, anna, clock } = f;
  const [caller, callee, other] = [
    await teacher.listen(),
    await anna.listen(),
    await anna.listen(),
  ];
  const { call, iceServers } = await teacher.do("call-start", {
    with: anna.id,
    client: caller.client,
    video: true,
  });
  assert.deepEqual(iceServers, [
    { urls: ["stun:stun.l.google.com:19302"] },
    {
      urls: ["turn:turn.example.com", "turns:turn.example.com"],
      username: "u",
      credential: "c",
    },
  ]);
  const ring = await callee.next("call");
  assert.equal(ring.with, teacher.id);
  assert.deepEqual(ring.call.ringing, [anna.id]);
  assert.equal(ring.call.video, true);
  // Someone who opens the page now also finds the call.
  assert.equal((await anna.person(teacher.id)).call.id, call.id);

  const joined = await anna.do("call-join", {
    with: teacher.id,
    client: callee.client,
    id: call.id,
  });
  assert.deepEqual(joined.call.peers, [
    { userId: teacher.id, client: caller.client },
    { userId: anna.id, client: callee.client },
  ]);
  await caller.next("call", (event) => event.call.peers.length === 2);
  // Her other tab stops ringing.
  assert.deepEqual(
    (await other.next("call", (event) => event.call.peers.length === 2)).call
      .ringing,
    [],
  );

  callee.socket.emit("signal", { to: caller.client, data: { sdp: "x" } });
  assert.deepEqual(await caller.next("signal"), {
    type: "signal",
    from: callee.client,
    data: { sdp: "x" },
  });
  // Only tabs that are in the call can send, and only to each other.
  other.socket.emit("signal", { to: caller.client, data: 1 });
  callee.socket.emit("signal", { to: other.client, data: 1 });
  callee.socket.emit("signal", null);
  assert.deepEqual(
    [...(await caller.drain()), ...(await other.drain())].filter(
      ({ type }) => type === "signal",
    ),
    [],
  );

  clock.now += 65000;
  await anna.do("call-leave", { with: teacher.id, client: callee.client });
  assert.equal((await caller.next("call")).call, null);
  await caller.next("update");
  assert.deepEqual(await lastCall(anna, teacher.id), {
    id: call.id,
    video: true,
    status: "ended",
    seconds: 65,
  });
  assert.equal((await anna.person(teacher.id)).conversation.unread, 0);
  assert.equal(
    (
      await anna.call("call-join", {
        with: teacher.id,
        client: callee.client,
        id: call.id,
      })
    ).status,
    410,
  );
});

test("calls can be declined, missed and interrupted", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris } = f;
  const [caller, callee] = [await teacher.listen(), await anna.listen()];
  const start = () =>
    teacher.call("call-start", { with: anna.id, client: caller.client });
  await start();
  // Nobody can be in two calls.
  const second = { with: boris.id, client: caller.client };
  assert.equal((await teacher.call("call-start", second)).status, 409);
  await anna.do("call-decline", { with: teacher.id });
  await caller.next("update");
  assert.equal((await lastCall(anna, teacher.id)).status, "declined");
  assert.equal((await anna.person(teacher.id)).conversation.unread, 0);

  await start();
  await teacher.do("call-leave", { with: anna.id, client: caller.client });
  await callee.next("people");
  assert.equal((await lastCall(anna, teacher.id)).status, "missed");
  assert.equal((await anna.person(teacher.id)).conversation.unread, 1);

  // Without a live connection there would be no way to set it up.
  assert.equal(
    (
      await teacher.call("call-start", {
        with: anna.id,
        client: "00000000-0000",
      })
    ).status,
    409,
  );
  const spy = { with: teacher.id, client: callee.client };
  assert.equal((await boris.call("call-join", spy)).status, 409);
});

test("a group call goes on until the last one leaves", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris } = f;
  const id = await f.createGroup();
  const tabs = {};
  for (const who of [teacher, anna, boris])
    tabs[who.username] = await who.listen();
  const join = (who, action = "call-join") =>
    who.do(action, { with: id, client: tabs[who.username].client });
  await join(teacher, "call-start");
  await boris.do("call-decline", { with: id });
  assert.deepEqual((await anna.person(id)).call.ringing, [anna.id]);
  // Starting where a call is already on means joining it.
  await join(anna, "call-start");
  assert.equal((await join(boris)).call.peers.length, 3);
  await teacher.do("group-remove", { with: id, member: boris.id });
  assert.equal((await anna.person(id)).call.peers.length, 2);
  const leave = (who) =>
    who.do("call-leave", { with: id, client: tabs[who.username].client });
  await leave(teacher);
  assert.equal((await anna.person(id)).call.peers.length, 1);
  await leave(anna);
  assert.equal((await anna.person(id)).call, null);
  await tabs.anna.next("update");
  assert.equal((await lastCall(anna, id)).status, "ended");
});

test("unanswered calls stop ringing and lost tabs leave", async () => {
  const connected = new Set(["tab-a", "tab-b"]);
  let gone;
  const sent = [];
  const calls = createCalls({
    ringMs: 30,
    graceMs: 30,
    hub: {
      send: (userId, type, payload) => sent.push([userId, type, payload]),
      hasClient: (_, client) => connected.has(client),
      onGone: (listener) => (gone = listener),
      onSignal() {},
    },
  });
  const chat = {
    isGroup: false,
    addressFor: (id) => (id === "a" ? "b" : "a"),
    conversation: { _id: "a:b", participants: ["a", "b"] },
  };
  const ended = [];
  const start = () =>
    calls.start({ id: "a" }, "tab-a", chat, {
      id: "1",
      video: false,
      settle: async (outcome) => ended.push(outcome.status),
    });
  start();
  await wait(60);
  assert.deepEqual(ended, ["missed"]);
  assert.deepEqual(sent.at(-1), ["b", "call", { with: "a", call: null }]);

  start();
  calls.join({ id: "b" }, "tab-b", chat, "1");
  // A short interruption is forgiven, a long one is not.
  connected.delete("tab-b");
  gone("b", "tab-b");
  connected.add("tab-b");
  await wait(60);
  assert.equal(calls.of("a:b").peers.length, 2);
  connected.delete("tab-b");
  gone("b", "tab-b");
  await wait(60);
  assert.deepEqual(ended, ["missed", "ended"]);
  calls.close();
});
