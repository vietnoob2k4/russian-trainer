import { test } from "node:test";
import assert from "node:assert/strict";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import service from "../src/lib/server/exam/exam-service.mjs";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const credentials = {
  teacher: { username: "admin", password: "admin-test-password" },
  student: { username: "learner", password: "learner-test-password" },
};
function request(section, body = {}, cookie, origin = "http://localhost:4173") {
  return new Request(`http://localhost:4173${section}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}
async function fixture(t) {
  const { db, rows, state } = fakeDatabase();
  const accounts = createAccountStore(db);
  const connection = {
    accounts,
    admin: createAdminStore(db),
    store: createExamStore(db),
    forUser: (id) => createExamStore(db, `app-user:${id}`),
    close: async () => {},
  };
  const app = createBackend({
    service,
    requireAccounts: true,
    env: { OPENAI_API_KEY: "never-expose-this-secret" },
    databaseSettings: { username: "db", password: "private-db-password" },
    connect: async () => connection,
  });
  t.after(() => app.close());
  await accounts.setup(credentials);
  const admin = await accounts.login(credentials.teacher),
    learner = await accounts.login(credentials.student);
  const adminCookie = `russo.account=${await accounts.createSession(admin)}`,
    learnerCookie = `russo.account=${await accounts.createSession(learner)}`;
  const call = (section, body = {}, cookie = adminCookie) =>
    app.fetch(request(`/api/admin/${section}`, body, cookie));
  return {
    app,
    call,
    accounts,
    connection,
    rows,
    state,
    admin,
    learner,
    adminCookie,
    learnerCookie,
  };
}

test("admin endpoints reject learners and ordinary teachers; no hashes or secrets are returned", async (t) => {
  const f = await fixture(t);
  for (const section of [
    "overview",
    "users",
    "exams",
    "questions",
    "attempts",
    "settings",
  ]) {
    assert.equal(
      (await f.app.fetch(request(`/api/admin/${section}`))).status,
      401,
    );
    assert.equal((await f.call(section, {}, f.learnerCookie)).status, 403);
  }
  const create = await f.call("users", {
    action: "create",
    username: "author",
    password: "author-password",
    role: "teacher",
    isAdmin: true,
  });
  assert.equal(create.status, 200);
  const teacher = await f.accounts.login({
    username: "author",
    password: "author-password",
  });
  assert.equal(teacher.isAdmin, false);
  const teacherCookie = `russo.account=${await f.accounts.createSession(teacher)}`;
  assert.equal((await f.call("overview", {}, teacherCookie)).status, 403);
  assert.equal(
    (await f.app.fetch(request("/api/exams/seed", {}, teacherCookie))).status,
    200,
  );
  const serialized =
    JSON.stringify(await (await f.call("users")).json()) +
    JSON.stringify(await (await f.call("settings")).json());
  for (const secret of [
    "passwordHash",
    "salt",
    "sessionVersion",
    "never-expose-this-secret",
    "private-db-password",
  ])
    assert.ok(!serialized.includes(secret));
  assert.equal(
    (
      await f.app.fetch(
        request(
          "/api/admin/users",
          {},
          f.adminCookie,
          "https://outside.example",
        ),
      )
    ).status,
    403,
  );
});

test("accounts can be created concurrently; locking, role changes and password resets revoke sessions", async (t) => {
  const f = await fixture(t);
  const outcomes = await Promise.all(
    Array.from({ length: 4 }, (_, i) =>
      f.call("users", {
        action: "create",
        username: `student${i}`,
        password: "student-password",
        role: "student",
      }),
    ),
  );
  assert.ok(outcomes.every((r) => r.status === 200));
  assert.equal((await f.accounts.listUsers()).length, 6);
  assert.equal(
    (
      await f.call("users", {
        action: "create",
        username: "student0",
        password: "student-password",
        role: "student",
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await f.call("users", {
        action: "update",
        id: f.admin.id,
        role: "student",
        disabled: false,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await f.call("users", {
        action: "update",
        id: f.admin.id,
        role: "admin",
        disabled: true,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await f.call("users", {
        action: "update",
        id: f.learner.id,
        role: "student",
        disabled: true,
      })
    ).status,
    200,
  );
  assert.equal(await f.accounts.getUser(f.learnerCookie.split("=")[1]), null);
  await assert.rejects(f.accounts.login(credentials.student), { status: 401 });
  assert.equal(
    (
      await f.call("users", {
        action: "update",
        id: f.learner.id,
        role: "student",
        disabled: false,
      })
    ).status,
    200,
  );
  assert.equal(await f.accounts.getUser(f.learnerCookie.split("=")[1]), null);
  const learner = await f.accounts.login(credentials.student);
  const oldSession = await f.accounts.createSession(learner);
  assert.equal(
    (
      await f.call("users", {
        action: "password",
        id: learner.id,
        password: "replacement-password",
      })
    ).status,
    200,
  );
  assert.equal(await f.accounts.getUser(oldSession), null);
  await assert.rejects(f.accounts.createSession(learner), { status: 401 });
  await assert.rejects(f.accounts.login(credentials.student), { status: 401 });
  assert.equal(
    (
      await f.accounts.login({
        username: "learner",
        password: "replacement-password",
      })
    ).id,
    learner.id,
  );
  const token = await f.accounts.createSession(
    await f.accounts.login({
      username: "learner",
      password: "replacement-password",
    }),
  );
  assert.equal(
    (
      await f.call("users", {
        action: "update",
        id: learner.id,
        role: "teacher",
        disabled: false,
      })
    ).status,
    200,
  );
  assert.equal(await f.accounts.getUser(token), null);
  assert.equal(
    (
      await f.accounts.login({
        username: "learner",
        password: "replacement-password",
      })
    ).role,
    "teacher",
  );
});

test("archiving hides saved and random exams, preserves attempts, and supports restoring and preview", async (t) => {
  const f = await fixture(t);
  assert.equal(
    (await f.app.fetch(request("/api/exams/seed", {}, f.adminCookie))).status,
    200,
  );
  const exams = (await (await f.call("exams")).json()).rows;
  const target = exams.find((e) => e.level === "A1");
  const config = {
    level: "A1",
    topic: "Tổng hợp",
    count: 30,
    mode: "ai",
    hints: false,
    examId: target.id,
  };
  const exam = await (
    await f.app.fetch(request("/api/exam", config, f.learnerCookie))
  ).json();
  assert.equal(
    (
      await f.app.fetch(
        request(
          "/api/grade",
          {
            token: exam.token,
            answers: exam.questions.map((q) => q.options[0]),
          },
          f.learnerCookie,
        ),
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await f.call("exams", {
        action: "update",
        id: target.id,
        title: "Đề kiểm tra [A1]",
        archived: true,
      })
    ).status,
    200,
  );
  assert.equal((await f.connection.store.listExams()).exams.length, 5);
  await assert.rejects(
    f.connection.store.getExam({ ...config }, () => {
      throw Error("must not generate");
    }),
    { status: 404 },
  );
  await assert.rejects(
    f.connection.store.getRandomExam({
      level: "A1",
      topic: "Tổng hợp",
      count: 30,
    }),
    { status: 422 },
  );
  const filtered = await (
    await f.call("exams", { state: "archived", search: "[A1]" })
  ).json();
  assert.equal(filtered.total, 1);
  const preview = await (
    await f.call("exams", { action: "detail", id: target.id })
  ).json();
  assert.equal(preview.exam.questions.length, 50);
  assert.ok(preview.exam.questions.every((q) => q.answer));
  const attempts = await (
    await f.call("attempts", { userId: f.learner.id })
  ).json();
  assert.equal(attempts.total, 1);
  assert.equal(attempts.rows[0].username, "learner");
  const detail = await (
    await f.call("attempts", { action: "detail", id: attempts.rows[0].id })
  ).json();
  assert.equal(detail.record.answers.length, 50);
  assert.equal(
    (await (await f.call("attempts", { userId: f.admin.id })).json()).total,
    0,
  );
  const questions = await (
    await f.call("questions", { type: "choice", search: "___" })
  ).json();
  assert.ok(questions.total > 0);
  assert.ok(questions.rows.every((q) => q.type === "choice"));
  const stats = await (await f.call("overview")).json();
  assert.equal(stats.archivedCount, 1);
  assert.equal(stats.examCount, 5);
  assert.equal(stats.attemptCount, 1);
  assert.equal(
    (
      await f.call("exams", {
        action: "update",
        id: target.id,
        archived: false,
      })
    ).status,
    200,
  );
  assert.equal((await f.connection.store.listExams()).exams.length, 6);
});

test("legacy teacher remains admin, invalid filters are rejected, failures are sanitized", async (t) => {
  const f = await fixture(t);
  delete f.rows.accounts[0].users[0].admin;
  for (const user of f.rows.accounts[0].users) delete user.roles;
  delete f.rows.accounts[0].revision;
  assert.equal((await f.accounts.login(credentials.teacher)).isAdmin, true);
  assert.equal(
    (
      await f.call("users", {
        action: "create",
        username: "legacy-new",
        password: "new-password",
        role: "student",
      })
    ).status,
    200,
  );
  for (const [section, body] of [
    ["questions", { type: "invalid" }],
    ["exams", { offset: -1 }],
    ["exams", { search: {} }],
    ["exams", { state: "invalid" }],
    ["exams", { action: "update", id: "missing", archived: false }],
  ])
    assert.ok((await f.call(section, body)).status >= 400);
  f.state.failWritesTo = "exams";
  const response = await f.call("exams", {
    action: "update",
    id: "missing",
    title: "title",
  });
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes("write failed"));
});
