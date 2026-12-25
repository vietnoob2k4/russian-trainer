import { test } from "node:test";
import assert from "node:assert/strict";
import { readBytes } from "../src/lib/server/http/read-bytes.mjs";
import { createActionRouter } from "../src/lib/server/http/action-router.mjs";
import { offsetOf, limitOf } from "../src/lib/server/http/paging.mjs";
import { fail } from "../src/lib/server/http/errors.mjs";
import { mentionedUsers } from "../src/lib/shared/mentions.js";
import { escapeRegex } from "../src/lib/shared/text-match.js";
import { createClassStore } from "../src/lib/server/classroom/class-store.mjs";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import { assertVote, pollOf } from "../src/lib/server/http/poll.mjs";
import { pairKey } from "../src/lib/server/http/input.mjs";
import {
  isStudyRoute,
  requiredPermissionsFor,
  routeNeedsDatabase,
} from "../src/lib/server/http/routes.mjs";
import { generateQuestions } from "../src/lib/server/exam/exam-generator.mjs";
import service from "../src/lib/server/exam/exam-service.mjs";
import { fakeDatabase } from "./helpers/fake-database.mjs";

test("readBytes enforces byte limit for both Content-Length and chunked streams", async () => {
  const overHeader = new Request("http://localhost:4173/test", {
    method: "POST",
    headers: { "content-length": "100" },
    body: "abc",
  });
  assert.equal(await readBytes(overHeader, 10), null);

  const ok = new Request("http://localhost:4173/test", {
    method: "POST",
    body: "hello",
  });
  assert.equal((await readBytes(ok, 10)).toString("utf8"), "hello");

  const chunked = new Request("http://localhost:4173/test", {
    method: "POST",
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(Buffer.from("123456"));
        controller.enqueue(Buffer.from("789012"));
        controller.close();
      },
    }),
    duplex: "half",
  });
  assert.equal(await readBytes(chunked, 10), null);
});

test("shared paging, regex escaping, mentions, and action router behave consistently", async () => {
  assert.equal(offsetOf(undefined), 0);
  assert.equal(offsetOf(20), 20);
  assert.throws(() => offsetOf(-1), { status: 400 });
  assert.equal(limitOf("500", 20, 100), 100);
  assert.equal(limitOf("abc", 15, 100), 15);
  assert.equal(escapeRegex("a.b*c(d)?"), "a\\.b\\*c\\(d\\)\\?");

  const users = [
    { id: "1", username: "anna" },
    { id: "2", username: "boris" },
  ];
  assert.deepEqual(
    mentionedUsers("Привет @Anna! Как дела?", users).map((u) => u.id),
    ["1"],
  );

  const router = createActionRouter({
    prefix: "/api/test/",
    guestActions: ["ping"],
    actions: {
      ping: async () => ({ ok: true }),
      secret: async (_ctx, body) => {
        if (body.boom) throw fail("bad input", 422);
        return { user: _ctx.user.id };
      },
    },
  });
  const post = (path, body) =>
    new Request(`http://localhost:4173${path}`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  assert.equal((await router(post("/api/test/ping", {}), {})).status, 200);
  assert.equal((await router(post("/api/test/secret", {}), {})).status, 401);
  assert.equal(
    (
      await router(post("/api/test/secret", { boom: true }), {
        user: { id: "u1" },
      })
    ).status,
    422,
  );
  assert.equal(
    (await router(post("/api/test/missing", {}), { user: { id: "u1" } }))
      .status,
    404,
  );
});

test("class-store.manage creates classes, assigns exams, and enriches submissions", async () => {
  const { db } = fakeDatabase();
  const classStore = createClassStore(db);
  await classStore.initialize();
  const teacher = { id: "t1", username: "teacher", isAdmin: true };
  const users = [
    teacher,
    { id: "s1", username: "student1", roles: [{ code: "student" }] },
  ];
  await db.collection("exams").insertOne({
    _id: "ex-1",
    version: 1,
    title: "A1 Sample",
    level: "A1",
    topic: "Tổng hợp",
    count: 1,
  });

  const created = await classStore.manage(
    {
      action: "create",
      name: "Russian A1",
      level: "A1",
      studentIds: ["s1"],
    },
    teacher,
    users,
  );
  assert.equal(created.classroom.name, "Russian A1");

  const assigned = await classStore.manage(
    {
      action: "assign",
      classId: created.classroom.id,
      examId: "ex-1",
      title: "Homework 1",
    },
    teacher,
    users,
  );
  assert.equal(assigned.assignment.examId, "ex-1");

  const detail = await classStore.manage(
    { action: "detail", id: created.classroom.id },
    teacher,
    users,
  );
  assert.equal(detail.students.length, 1);
  assert.equal(detail.assignments[0].completedCount, 0);
});

test("POST /api/activity validates paths and requires auth", async (t) => {
  const { db } = fakeDatabase();
  const accounts = createAccountStore(db);
  await accounts.setup({
    teacher: { username: "teacher", password: "password123" },
    student: { username: "student", password: "password123" },
  });
  const app = createBackend({
    service,
    env: { EXAM_SECRET: "test-secret" },
    requireAccounts: true,
    databaseSettings: { username: "u", password: "p" },
    connect: async () => ({
      accounts,
      admin: createAdminStore(db),
      store: createExamStore(db),
      forUser: (id) => createExamStore(db, `app-user:${id}`),
      close: async () => {},
    }),
  });
  t.after(() => app.close());

  const req = (body, cookie) =>
    new Request("http://localhost:4173/api/activity", {
      method: "POST",
      headers: {
        origin: "http://localhost:4173",
        "Content-Type": "application/json",
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body),
    });

  assert.equal((await app.fetch(req({ path: "/portal" }))).status, 401);
  const login = await app.fetch(
    new Request("http://localhost:4173/api/auth/login", {
      method: "POST",
      headers: {
        origin: "http://localhost:4173",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username: "student", password: "password123" }),
    }),
  );
  const cookie = login.headers.get("set-cookie").split(";")[0];
  assert.equal((await app.fetch(req({ path: "/portal" }, cookie))).status, 200);
  assert.equal(
    (await app.fetch(req({ path: "/invalid-unknown" }, cookie))).status,
    400,
  );
});

test("shared poll, pairKey, and route policy helpers work consistently", () => {
  assert.equal(pairKey("u2", "u1"), pairKey("u1", "u2"));
  const poll = pollOf(
    { question: "Favorite?", multiple: false, options: ["One", "Two"] },
    "u1",
  );
  assert.equal(poll.options.length, 2);
  assert.deepEqual(assertVote(poll, [poll.options[0].id]), [
    poll.options[0].id,
  ]);
  assert.throws(
    () => assertVote(poll, [poll.options[0].id, poll.options[1].id]),
    {
      status: 400,
    },
  );

  assert.equal(isStudyRoute("/api/exam"), true);
  assert.equal(isStudyRoute("/api/blog"), false);
  assert.deepEqual(requiredPermissionsFor("/api/exam", { fresh: true }), [
    "EXAM_GENERATE",
  ]);
  assert.deepEqual(requiredPermissionsFor("/api/exams/seed", {}), [
    "EXAM_SEED",
  ]);
  assert.equal(routeNeedsDatabase("/api/exam", { mode: "sample" }), false);
  assert.equal(routeNeedsDatabase("/api/exam", { mode: "ai" }), true);
});

test("admin.overview caches results briefly and invalidates on exam writes", async () => {
  const { db } = fakeDatabase();
  let t = 1_760_000_000_000;
  const admin = createAdminStore(db, () => t);
  await admin.initialize();
  const first = await admin.overview({ range: "month" }, []);
  assert.equal(first.examCount, 0);

  const created = await admin.exams({
    action: "create",
    title: "Cached Test Exam",
    topic: "Tổng hợp",
    level: "A1",
    questions: [
      {
        type: "choice",
        prompt: "Выберите приветствие",
        options: ["Привет", "Пока"],
        answer: "Привет",
        explanation: "Привет means hello.",
      },
    ],
  });
  const afterCreate = await admin.overview({ range: "month" }, []);
  assert.equal(afterCreate.examCount, 1);

  await admin.exams({
    action: "update",
    id: created.exam.id,
    title: "Renamed Test Exam",
  });
  await admin.exams({ action: "delete", id: created.exam.id });
  const afterDelete = await admin.overview({ range: "month" }, []);
  assert.equal(afterDelete.examCount, 0);

  // Within 30s TTL returns exact cached object reference
  const cachedA = await admin.overview({ range: "month" }, []);
  t += 5_000;
  const cachedB = await admin.overview({ range: "month" }, []);
  assert.equal(cachedA, cachedB);
  t += 30_000;
  const refreshed = await admin.overview({ range: "month" }, []);
  assert.notEqual(cachedA, refreshed);
});

test("exam-store updateDraft updates answers without resending exam or token", async () => {
  const { db } = fakeDatabase();
  const store = createExamStore(db, "user-1");
  await store.initialize();
  const exam = { attemptId: "att-1", level: "A1", questions: [{ id: 0 }] };
  await store.saveDraft({
    attemptId: "att-1",
    exam,
    token: "tok-1",
    answers: ["a"],
    checks: [],
  });
  const slim = await store.updateDraft({
    attemptId: "att-1",
    answers: ["b"],
    checks: [null],
  });
  assert.equal(slim.saved, true);
  const loaded = await store.getDraft("att-1");
  assert.equal(loaded.token, "tok-1");
  assert.deepEqual(loaded.answers, ["b"]);
  assert.equal(
    await store.updateDraft({
      attemptId: "missing",
      answers: ["x"],
      checks: [],
    }),
    null,
  );
});

test("exam-generator parses valid OpenAI JSON response with mocked fetch", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        status: "completed",
        output: [
          {
            content: [
              {
                type: "output_text",
                text: JSON.stringify({
                  title: "AI A1",
                  questions: [
                    {
                      prompt: "Как сказать 'xin chào'?",
                      context: "",
                      type: "choice",
                      options: ["Привет", "Пока", "Спасибо", "Нет"],
                      answer: "Привет",
                      alternatives: [],
                      explanation: "Привет nghĩa là xin chào.",
                      hint: "Từ chào thân mật",
                      audioText: "",
                      imageScene: "",
                      tokens: [],
                      rubric: "",
                    },
                  ],
                }),
              },
            ],
          },
        ],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  const items = await generateQuestions(
    { OPENAI_API_KEY: "test-key" },
    {
      level: "A1",
      topic: "Tổng hợp",
      count: 1,
      profile: "choice",
      lang: "vi-ru",
    },
    1,
    [],
  );
  assert.equal(items.length, 1);
  assert.equal(items[0].answer, "Привет");
});
