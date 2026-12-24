import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { io as connect } from "socket.io-client";
import service from "../src/lib/server/exam/exam-service.mjs";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createChatHub } from "../src/lib/server/chat/chat-hub.mjs";
import { createChatStore } from "../src/lib/server/chat/chat-store.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const origin = "http://localhost:4173";
const password = "chat-test-password";
const request = (path, body, cookie = "") =>
  new Request(`${origin}${path}`, {
    method: body ? "POST" : "GET",
    headers: { origin, "Content-Type": "application/json", cookie },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

async function fixture(t, hubOptions) {
  const { db, rows, state } = fakeDatabase();
  const accounts = createAccountStore(db);
  const app = createBackend({
    service,
    env: {},
    requireAccounts: true,
    databaseSettings: { username: "db", password: "db-password" },
    connect: async () => ({
      accounts,
      chat: createChatStore(db),
      admin: createAdminStore(db),
      store: createExamStore(db),
      forUser: (id) => createExamStore(db, `app-user:${id}`),
      close: async () => {},
    }),
  });
  t.after(() => app.close());
  await accounts.setup({
    teacher: { username: "admin", password },
    student: { username: "anna", password },
  });
  const admin = await accounts.login({ username: "admin", password });
  for (const [username, role] of [
    ["boris", "student"],
    ["teacher", "teacher"],
  ])
    await accounts.manageUser(
      { action: "create", username, password, role },
      admin,
    );
  const people = {};
  for (const username of ["admin", "anna", "boris", "teacher"]) {
    const user = await accounts.login({ username, password });
    const cookie = `russo.account=${await accounts.createSession(user)}`;
    people[username] = {
      id: user.id,
      cookie,
      async post(path, body) {
        const response = await app.fetch(request(path, body, cookie));
        return { status: response.status, body: await response.json() };
      },
      chat(action, body = {}) {
        return this.post(`/api/chat/${action}`, body);
      },
    };
  }
  const server = createServer();
  const io = new Server(server);
  app.attachChat(io);
  const hub = createChatHub(hubOptions);
  t.after(() => io.close());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const site = `http://127.0.0.1:${server.address().port}`;
  /** Opens a socket; `next()` resolves to its next event. */
  async function listen(
    { cookie },
    { origin = site, transport = "websocket", namespace = "/" } = {},
  ) {
    const socket = connect(site + namespace, {
      forceNew: true,
      reconnection: false,
      transports: [transport],
      extraHeaders: { cookie, origin },
    });
    t.after(() => socket.disconnect());
    const events = [];
    let wake;
    const add = (event) => {
      events.push(event);
      wake?.();
    };
    socket.on("connect", () => add({ type: "connect" }));
    for (const type of ["connect_error", "disconnect"])
      socket.on(type, (cause) =>
        add({ type, message: cause.message ?? cause }),
      );
    socket.onAny((type, payload) => add({ type, ...payload }));
    return {
      close: () => socket.disconnect(),
      async next() {
        while (!events.length) await new Promise((resolve) => (wake = resolve));
        return events.shift();
      },
    };
  }
  return { app, accounts, rows, state, people, admin, listen, io, hub };
}

test("learners reach staff and admin but not each other", async (t) => {
  const { people, app } = await fixture(t);
  const { anna, boris, teacher, admin } = people;
  const names = async (who) =>
    (await who.chat("people")).body.people.map((p) => p.username).sort();
  assert.deepEqual(await names(anna), ["admin", "teacher"]);
  assert.deepEqual(await names(teacher), ["admin", "anna", "boris"]);
  assert.deepEqual(await names(admin), ["anna", "boris", "teacher"]);
  const send = (who, to) => who.chat("send", { with: to, text: "Привет" });
  assert.equal((await send(anna, teacher.id)).status, 200);
  assert.equal((await send(teacher, anna.id)).status, 200);
  assert.equal((await send(anna, admin.id)).status, 200);
  assert.equal((await send(admin, anna.id)).status, 200);
  for (const to of [boris.id, anna.id, "missing"])
    assert.equal((await send(anna, to)).status, 403);
  for (const to of [undefined, "a:b", { $ne: null }])
    assert.equal((await send(anna, to)).status, 400);
  for (const text of [undefined, "  ", "x".repeat(2001), { $ne: 1 }])
    assert.equal(
      (await anna.chat("send", { with: teacher.id, text })).status,
      400,
    );
  for (const action of ["people", "messages", "send", "read"])
    assert.equal(
      (await app.fetch(request(`/api/chat/${action}`, {}))).status,
      401,
    );
  assert.equal((await anna.chat("unknown", { with: teacher.id })).status, 404);
});

test("a conversation is readable by its two people only", async (t) => {
  const { people } = await fixture(t);
  const { anna, boris, teacher, admin } = people;
  await anna.chat("send", { with: teacher.id, text: "Секрет" });
  // Boris cannot read Anna's or Teacher's messages.
  for (const id of [anna.id, teacher.id])
    assert.deepEqual(
      (await boris.chat("messages", { with: id })).body.messages,
      [],
    );
  // Admin holds CHAT_ANYONE and can converse directly with learners & staff,
  // while accounts without CHAT_USE remain blocked.
  assert.equal(
    (await admin.chat("send", { with: anna.id, text: "Hi" })).status,
    200,
  );
  assert.equal((await admin.chat("messages", { with: anna.id })).status, 200);
  assert.equal(
    (
      await boris.chat("messages", {
        with: `${anna.id}:${teacher.id}`,
      })
    ).status,
    400,
  );
  const own = await teacher.chat("messages", { with: anna.id });
  assert.equal(own.body.messages[0].text, "Секрет");
  assert.equal(own.body.messages[0].from, anna.id);
});

test("unread counts and paging", async (t) => {
  const { people, rows } = await fixture(t);
  const { anna, teacher } = people;
  const store = (i) => anna.chat("send", { with: teacher.id, text: `m${i}` });
  for (let i = 0; i < 30; i++) assert.equal((await store(i)).status, 200);
  assert.equal((await store(30)).status, 429);
  const withAnna = async () =>
    (await teacher.chat("people")).body.people.find((p) => p.id === anna.id);
  assert.equal((await withAnna()).conversation.unread, 30);
  assert.equal((await withAnna()).conversation.lastMessage.text, "m29");
  await teacher.chat("send", { with: anna.id, text: "reply" });
  await teacher.chat("read", { with: anna.id });
  assert.equal((await withAnna()).conversation.unread, 0);
  assert.equal(rows.chat_conversations.length, 1);

  const latest = (await anna.chat("messages", { with: teacher.id })).body;
  assert.equal(latest.hasMore, true);
  assert.deepEqual(
    latest.messages.map((m) => m.text),
    [...Array.from({ length: 29 }, (_, i) => `m${i + 1}`), "reply"],
  );
  const older = (
    await anna.chat("messages", {
      with: teacher.id,
      before: latest.messages[0].id,
    })
  ).body;
  assert.deepEqual(
    older.messages.map((m) => m.text),
    ["m0"],
  );
  assert.equal(older.hasMore, false);
});

test("live events reach both people and nobody else", async (t) => {
  const f = await fixture(t);
  const { anna, boris, teacher } = f.people;
  const [annaLive, borisLive] = [await f.listen(anna), await f.listen(boris)];
  assert.deepEqual(await annaLive.next(), { type: "connect" });
  assert.deepEqual(await borisLive.next(), { type: "connect" });
  const teacherLive = await f.listen(teacher);
  assert.deepEqual(await teacherLive.next(), { type: "connect" });
  // Learners see staff/admin arrive; Anna was not told about Boris.
  const arrived = { type: "presence", id: teacher.id, online: true };
  assert.deepEqual(await annaLive.next(), arrived);
  assert.deepEqual(await borisLive.next(), arrived);
  await anna.chat("send", { with: teacher.id, text: "Вопрос" });
  const received = await teacherLive.next();
  assert.equal(received.type, "message");
  assert.equal(received.with, anna.id);
  assert.equal(received.message.text, "Вопрос");
  assert.equal((await annaLive.next()).with, teacher.id);
  teacherLive.close();
  // The next thing Boris hears is the teacher leaving, not the message.
  const { activeAt, ...left } = await borisLive.next();
  assert.deepEqual(left, { ...arrived, online: false });
  assert.ok(Math.abs(activeAt - Date.now()) < 5000);
});

test("sockets need this site's page and a session that may chat", async (t) => {
  const f = await fixture(t);
  const { anna, admin } = f.people;
  f.rows.accounts[0].roles = [
    {
      code: "no_chat",
      name: "No Chat",
      permissions: ["OVERVIEW_VIEW"],
      active: true,
    },
  ];
  await f.accounts.manageUser(
    {
      action: "create",
      username: "nochat",
      password: "no-chat-password",
      roles: ["no_chat"],
    },
    f.admin,
  );
  const noChatLogin = await f.accounts.login({
    username: "nochat",
    password: "no-chat-password",
  });
  const noChat = {
    cookie: `russo.account=${await f.accounts.createSession(noChatLogin)}`,
  };
  const refused = { type: "connect_error", message: "FORBIDDEN" };
  for (const [who, options] of [
    [{ cookie: "" }],
    [{ cookie: "russo.account=forged" }],
    [noChat],
    [anna, { origin: "https://evil.example" }],
  ])
    assert.deepEqual(await (await f.listen(who, options)).next(), refused);
  for (const target of [anna, admin]) {
    const live = await f.listen(target, { transport: "websocket" });
    assert.deepEqual(await live.next(), { type: "connect" });
    live.close();
  }
  const pollingLive = await f.listen(anna, { transport: "polling" });
  assert.deepEqual(await pollingLive.next(), { type: "connect" });
  pollingLive.close();
});

test("a socket ends with its session", async (t) => {
  const f = await fixture(t, { recheckMs: 20 });
  const user = { id: "u1", isAdmin: false, permissions: ["CHAT_USE"] };
  let current = user;
  f.hub.attach(f.io.of("/recheck"), async () => ({
    user,
    reload: async () => current,
  }));
  const live = await f.listen(f.people.anna, { namespace: "/recheck" });
  assert.deepEqual(await live.next(), { type: "connect" });
  assert.equal(f.hub.isOnline("u1"), true);
  current = null;
  assert.deepEqual(await live.next(), {
    type: "disconnect",
    message: "io server disconnect",
  });
  assert.equal(f.hub.isOnline("u1"), false);
});

test("a question is copied from the sender's own attempt", async (t) => {
  const { people } = await fixture(t);
  const { anna, boris, teacher } = people;
  const exam = (
    await anna.post("/api/exam", {
      level: "A1",
      topic: "Tổng hợp",
      count: 30,
      hints: true,
      mode: "sample",
      sessionMode: "practice",
    })
  ).body;
  const graded = await anna.post("/api/grade", {
    token: exam.token,
    answers: exam.questions.map((q) => q.options[0]),
  });
  assert.equal(graded.status, 200);
  const question = { attemptId: exam.attemptId, index: 2, prompt: "forged" };
  const sent = await anna.chat("send", {
    with: teacher.id,
    text: "Почему?",
    question,
  });
  assert.equal(sent.status, 200);
  assert.equal(sent.body.message.question.prompt, exam.questions[2].prompt);
  assert.equal(sent.body.message.question.number, 3);
  assert.equal(sent.body.message.question.answer, exam.questions[2].options[0]);
  assert.ok(sent.body.message.question.correction);
  for (const [who, reference, status] of [
    [boris, question, 404],
    [anna, { ...question, index: 99 }, 404],
    [anna, { ...question, index: "2" }, 400],
  ])
    assert.equal(
      (
        await who.chat("send", {
          with: teacher.id,
          text: "?",
          question: reference,
        })
      ).status,
      status,
    );
});

test("losing the right or being locked stops chat", async (t) => {
  const f = await fixture(t);
  const { anna, teacher, admin } = f.people;
  // Seed a custom role manager to test dynamic permission revocation on student role.
  f.rows.accounts[0].roles = [
    {
      code: "role_mgr",
      name: "Role Manager",
      permissions: ["ROLE_VIEW", "ROLE_MANAGE", "CHAT_USE"],
      active: true,
    },
  ];
  await f.accounts.manageUser(
    {
      action: "create",
      username: "rolemgr",
      password: "test-chat-password",
      roles: ["role_mgr"],
    },
    f.admin,
  );
  const mgrLogin = await f.accounts.login({
    username: "rolemgr",
    password: "test-chat-password",
  });
  const mgrCookie = `russo.account=${await f.accounts.createSession(mgrLogin)}`;

  await anna.chat("send", { with: teacher.id, text: "Привет" });
  const user = (body) => admin.post("/api/admin/users", body);
  await user({
    action: "update",
    id: teacher.id,
    role: "teacher",
    disabled: true,
  });
  assert.equal(
    (await anna.chat("send", { with: teacher.id, text: "?" })).status,
    403,
  );
  // The history stays, marked as closed.
  const [person] = (await anna.chat("people")).body.people.filter(
    (p) => p.id === teacher.id,
  );
  assert.equal(person.canSend, false);
  const roleRes = await f.app.fetch(
    request(
      "/api/admin/roles",
      {
        action: "update",
        code: "student",
        permissions: [],
      },
      mgrCookie,
    ),
  );
  assert.equal(roleRes.status, 200);
  const refused = await anna.chat("people");
  assert.equal(refused.status, 403);
  assert.equal(refused.body.code, "FORBIDDEN");
  // Database errors are not passed on.
  f.state.failWritesTo = "chat_messages";
  const failed = await f.app.fetch(
    request("/api/chat/send", { with: teacher.id, text: "x" }, mgrCookie),
  );
  assert.ok(failed.status >= 400);
  assert.ok(!(await failed.text()).includes("write failed"));
});
