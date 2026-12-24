import test from "node:test";
import assert from "node:assert/strict";
import service from "../src/lib/server/exam/exam-service.mjs";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createChatStore } from "../src/lib/server/chat/chat-store.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const origin = "http://localhost:4173";
const password = "chat-test-password";
const request = (path, body, cookie = "", signal) =>
  new Request(`${origin}${path}`, {
    method: body ? "POST" : "GET",
    headers: { origin, "Content-Type": "application/json", cookie },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal,
  });

async function fixture(t) {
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
  /** Opens the live stream; `next()` resolves to the next event. */
  async function listen({ cookie }) {
    const abort = new AbortController();
    t.after(() => abort.abort());
    const response = await app.fetch(
      request("/api/chat/events", null, cookie, abort.signal),
    );
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /^text\/event-stream/);
    const reader = response.body.getReader();
    return {
      close: () => abort.abort(),
      async next() {
        const { value } = await reader.read();
        return JSON.parse(new TextDecoder().decode(value).slice(6));
      },
    };
  }
  return { app, accounts, rows, state, people, admin, listen };
}

test("learners reach staff but not each other", async (t) => {
  const { people, app } = await fixture(t);
  const { anna, boris, teacher, admin } = people;
  const names = async (who) =>
    (await who.chat("people")).body.people.map((p) => p.username).sort();
  // Admin does not participate in chat/study.
  assert.deepEqual(await names(anna), ["teacher"]);
  assert.deepEqual(await names(teacher), ["anna", "boris"]);
  assert.equal((await admin.chat("people")).status, 403);
  const send = (who, to) => who.chat("send", { with: to, text: "Привет" });
  assert.equal((await send(anna, teacher.id)).status, 200);
  assert.equal((await send(teacher, anna.id)).status, 200);
  for (const to of [boris.id, anna.id, admin.id, "missing"])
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
  assert.equal(
    (await app.fetch(request("/api/chat/events", null))).status,
    401,
  );
  assert.equal((await anna.chat("unknown", { with: teacher.id })).status, 404);
});

test("a conversation is readable by its two people only", async (t) => {
  const { people } = await fixture(t);
  const { anna, boris, teacher, admin } = people;
  await anna.chat("send", { with: teacher.id, text: "Секрет" });
  // Boris cannot read Anna's or Teacher's messages; admin has no chat access at all.
  for (const id of [anna.id, teacher.id])
    assert.deepEqual(
      (await boris.chat("messages", { with: id })).body.messages,
      [],
    );
  assert.equal((await admin.chat("messages", { with: anna.id })).status, 403);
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
  assert.deepEqual(await annaLive.next(), { type: "ready" });
  assert.deepEqual(await borisLive.next(), { type: "ready" });
  const teacherLive = await f.listen(teacher);
  assert.deepEqual(await teacherLive.next(), { type: "ready" });
  // Learners see staff arrive; Anna was not told about Boris.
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
  assert.deepEqual(await borisLive.next(), { ...arrived, online: false });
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
