import { test } from "node:test";
import assert from "node:assert/strict";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import service from "../src/lib/server/exam/exam-service.mjs";
import {
  exerciseTypeLabel,
  profileLabel,
  skillLabel,
} from "../src/lib/shared/i18n.js";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const credentials = {
  teacher: { username: "teacher", password: "test-teacher-password" },
  student: { username: "student", password: "test-student-password" },
};
const sampleConfig = {
  level: "A1",
  topic: "Tổng hợp",
  count: 30,
  hints: true,
  mode: "sample",
};
function request(path, body, cookie) {
  return new Request(`http://localhost:4173${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      origin: "http://localhost:4173",
      ...(cookie ? { cookie } : {}),
      "Content-Type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
const cookieOf = (response) => response.headers.get("set-cookie").split(";")[0];
function fixture({
  password = "db-password",
  env = { EXAM_SECRET: "test-exam-secret" },
} = {}) {
  const { db } = fakeDatabase();
  const connection = {
    accounts: createAccountStore(db),
    store: createExamStore(db),
    forUser: (id) => createExamStore(db, `app-user:${id}`),
    close: async () => {},
  };
  return () =>
    createBackend({
      service,
      env,
      requireAccounts: true,
      databaseSettings: { username: "db-user", password },
      connect: async () => connection,
    });
}
async function signIn(app) {
  const response = await app.fetch(
    request("/api/auth/login", credentials.student),
  );
  assert.equal(response.status, 200);
  return cookieOf(response);
}

test("Vietnamese labels come from the exercise definitions instead of raw keys", () => {
  assert.equal(
    exerciseTypeLabel("reading_choice", "vi-ru"),
    "Đọc hiểu · trắc nghiệm",
  );
  assert.equal(
    profileLabel("mixed", "vi-ru"),
    "Toàn diện · Nghe, nói, đọc, viết",
  );
  assert.equal(skillLabel("language", "vi-ru"), "Ngữ pháp & từ vựng");
  assert.equal(skillLabel("language", "ru"), "Грамматика и лексика");
  assert.equal(exerciseTypeLabel("unknown", "vi-ru"), "unknown");
  assert.equal(exerciseTypeLabel("unknown", "ru", "Dự phòng"), "Dự phòng");
});

test("non-object JSON bodies are rejected as bad requests", async () => {
  for (const path of ["/api/exam", "/api/check", "/api/grade"])
    for (const body of [null, [], 7, "text"]) {
      const response = await service.fetch(request(path, body), {});
      assert.equal(response.status, 400, `${path} ${JSON.stringify(body)}`);
      assert.equal((await response.json()).error, "Dữ liệu không hợp lệ.");
    }
});

test("hand-written bank tokens cannot read answers once papers are sealed", async (t) => {
  const app = fixture()();
  t.after(() => app.close());
  await app.fetch(request("/api/auth/setup", credentials));
  const cookie = await signIn(app);
  const forged = {
    level: "A1",
    ids: Array.from({ length: 30 }, (_, i) => i),
    sessionMode: "practice",
  };
  const check = await app.fetch(
    request(
      "/api/check",
      { token: forged, questionId: 0, answer: "x" },
      cookie,
    ),
  );
  assert.equal(check.status, 400);
  assert.equal("correction" in (await check.json()), false);
  const grade = await app.fetch(
    request(
      "/api/grade",
      { token: forged, answers: Array(30).fill("x") },
      cookie,
    ),
  );
  assert.equal(grade.status, 400);
});

test("drafts survive a restart and unusable drafts are discarded", async (t) => {
  const backend = fixture();
  let app = backend();
  await app.fetch(request("/api/auth/setup", credentials));
  let cookie = await signIn(app);
  const exam = await (
    await app.fetch(request("/api/exam", sampleConfig, cookie))
  ).json();
  const answers = exam.questions.map(() => "");
  const { token, ...paper } = exam;
  const saved = await app.fetch(
    request(
      "/api/exam/draft",
      { attemptId: exam.attemptId, exam: paper, token, answers, checks: [] },
      cookie,
    ),
  );
  assert.equal(saved.status, 200);

  // Same key material after a restart: the stored token still opens.
  await app.close();
  app = backend();
  t.after(() => app.close());
  cookie = await signIn(app);
  const restored = await (
    await app.fetch(request("/api/exam/draft", undefined, cookie))
  ).json();
  assert.equal(restored.draft.attemptId, exam.attemptId);
  const graded = await app.fetch(
    request("/api/grade", { token: restored.draft.token, answers }, cookie),
  );
  assert.equal(graded.status, 200);
});

test("a draft whose paper can no longer be opened is dropped instead of restored", async (t) => {
  const { db } = fakeDatabase();
  const connection = {
    accounts: createAccountStore(db),
    store: createExamStore(db),
    forUser: (id) => createExamStore(db, `app-user:${id}`),
    close: async () => {},
  };
  const backend = (examSecret) =>
    createBackend({
      service,
      env: { EXAM_SECRET: examSecret },
      requireAccounts: true,
      databaseSettings: { username: "db-user", password: "db-password" },
      connect: async () => connection,
    });
  let app = backend("first-exam-secret");
  await app.fetch(request("/api/auth/setup", credentials));
  let cookie = await signIn(app);
  const exam = await (
    await app.fetch(request("/api/exam", sampleConfig, cookie))
  ).json();
  const { token, ...paper } = exam;
  await app.fetch(
    request(
      "/api/exam/draft",
      {
        attemptId: exam.attemptId,
        exam: paper,
        token,
        answers: exam.questions.map(() => ""),
      },
      cookie,
    ),
  );
  await app.close();

  // Different key material: the token is dead, so the draft must not come back.
  app = backend("second-exam-secret");
  t.after(() => app.close());
  cookie = await signIn(app);
  for (let i = 0; i < 2; i++) {
    const response = await app.fetch(
      request("/api/exam/draft", undefined, cookie),
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).draft, null);
  }
});

test("login attempts are limited per client address", async (t) => {
  const app = fixture()();
  t.after(() => app.close());
  await app.fetch(request("/api/auth/setup", credentials), "10.0.0.9");
  const wrong = { username: "teacher", password: "wrong-password-value" };
  for (let i = 0; i < 10; i++)
    assert.equal(
      (await app.fetch(request("/api/auth/login", wrong), "10.0.0.1")).status,
      i < 4 ? 401 : 423,
    );
  assert.equal(
    (await app.fetch(request("/api/auth/login", wrong), "10.0.0.1")).status,
    429,
  );
  // Another client is not locked out by the first one.
  assert.equal(
    (
      await app.fetch(
        request("/api/auth/login", credentials.student),
        "10.0.0.2",
      )
    ).status,
    200,
  );
});

test("requests without a database report the database, not a missing login", async (t) => {
  const app = createBackend({
    service,
    env: {},
    requireAccounts: true,
    databaseSettings: { username: "db-user", password: "db-password" },
    connect: async () => {
      throw new Error("offline");
    },
  });
  t.after(() => app.close());
  const response = await app.fetch(request("/api/exams", {}));
  assert.equal(response.status, 401);
  assert.equal((await response.json()).code, "DB_REQUIRED");
  const status = await (await app.fetch(request("/api/status"))).json();
  assert.equal(status.dbConnected, false);
  assert.equal("cluster" in status, false);
});
