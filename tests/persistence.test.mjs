import { test } from "node:test";
import assert from "node:assert/strict";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import service from "../src/lib/server/exam/exam-service.mjs";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const credentials = {
  teacher: { username: "teacher", password: "test-teacher-password" },
  student: { username: "student", password: "test-student-password" },
};

function request(path, body, cookie, origin = "http://localhost:4173") {
  return new Request(`http://localhost:4173${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      origin,
      ...(cookie ? { cookie } : {}),
      "Content-Type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

const cookieOf = (response) => response.headers.get("set-cookie").split(";")[0];

async function setupUsers(now = Date.now) {
  const { db, rows, state } = fakeDatabase();
  const accounts = createAccountStore(db, now);
  const connection = {
    accounts,
    store: createExamStore(db),
    forUser: (id) => createExamStore(db, `app-user:${id}`),
    close: async () => {},
  };
  const app = createBackend({
    service,
    env: { EXAM_SECRET: "test-secret" },
    requireAccounts: true,
    databaseSettings: { username: "db-user", password: "db-password" },
    connect: async () => connection,
    now,
  });

  const setupRes = await app.fetch(request("/api/auth/setup", credentials));
  assert.equal(setupRes.status, 200);
  const adminCookie = cookieOf(setupRes);

  const createTeacher = await app.fetch(
    request(
      "/api/admin/users",
      {
        action: "create",
        username: "author1",
        password: "author-test-password",
        role: "teacher",
      },
      adminCookie,
    ),
  );
  assert.equal(createTeacher.status, 200);
  const teacherRes = await app.fetch(
    request("/api/auth/login", {
      username: "author1",
      password: "author-test-password",
    }),
  );
  assert.equal(teacherRes.status, 200);
  const teacherCookie = cookieOf(teacherRes);

  const studentRes = await app.fetch(
    request("/api/auth/login", credentials.student),
  );
  assert.equal(studentRes.status, 200);
  const studentCookie = cookieOf(studentRes);

  return { app, rows, state, adminCookie, teacherCookie, studentCookie };
}

test("exam_drafts persist per user, restore across requests, delete on submit and reject post-submit saves", async () => {
  const { app, adminCookie, teacherCookie, studentCookie } = await setupUsers();

  // Admin cannot access study draft endpoints.
  assert.equal(
    (await app.fetch(request("/api/exam/draft", undefined, adminCookie)))
      .status,
    403,
  );

  // Start a sample exam as student.
  const startRes = await app.fetch(
    request(
      "/api/exam",
      {
        mode: "sample",
        level: "A1",
        topic: "Tổng hợp",
        count: 30,
        hints: true,
        sessionMode: "practice",
      },
      studentCookie,
    ),
  );
  assert.equal(startRes.status, 200);
  const exam = await startRes.json();

  // Save draft answers.
  const answers = exam.questions.map((_, i) => (i === 0 ? "test-ans" : ""));
  const saveRes = await app.fetch(
    request(
      "/api/exam/draft",
      {
        attemptId: exam.attemptId,
        exam: { ...exam, token: undefined },
        token: exam.token,
        answers,
        checks: exam.questions.map(() => null),
      },
      studentCookie,
    ),
  );
  assert.equal(saveRes.status, 200);
  assert.equal((await saveRes.json()).saved, true);

  // Student restores draft.
  const getStudentDraft = await app.fetch(
    request("/api/exam/draft", undefined, studentCookie),
  );
  assert.equal(getStudentDraft.status, 200);
  const studentDraftData = await getStudentDraft.json();
  assert.equal(studentDraftData.draft.attemptId, exam.attemptId);
  assert.equal(studentDraftData.draft.answers[0], "test-ans");

  // Teacher does not see student's draft.
  const getTeacherDraft = await app.fetch(
    request("/api/exam/draft", undefined, teacherCookie),
  );
  assert.equal(getTeacherDraft.status, 200);
  assert.equal((await getTeacherDraft.json()).draft, null);

  // Submit the exam -> draft is automatically deleted.
  const gradeRes = await app.fetch(
    request("/api/grade", { token: exam.token, answers }, studentCookie),
  );
  assert.equal(gradeRes.status, 200);

  const afterSubmit = await app.fetch(
    request("/api/exam/draft", undefined, studentCookie),
  );
  assert.equal(afterSubmit.status, 200);
  assert.equal((await afterSubmit.json()).draft, null);

  // Saving draft for an already submitted attempt returns 409.
  const postSubmitSave = await app.fetch(
    request(
      "/api/exam/draft",
      {
        attemptId: exam.attemptId,
        token: exam.token,
        answers,
      },
      studentCookie,
    ),
  );
  assert.equal(postSubmitSave.status, 409);
});

test("exam_drafts support explicit deletion when discarding", async () => {
  const { app, studentCookie } = await setupUsers();

  const startRes = await app.fetch(
    request(
      "/api/exam",
      {
        mode: "sample",
        level: "A2",
        topic: "Tổng hợp",
        count: 30,
        hints: false,
      },
      studentCookie,
    ),
  );
  const exam = await startRes.json();
  const answers = exam.questions.map(() => "");

  await app.fetch(
    request(
      "/api/exam/draft",
      { attemptId: exam.attemptId, token: exam.token, answers },
      studentCookie,
    ),
  );

  const delRes = await app.fetch(
    request(
      "/api/exam/draft",
      { action: "delete", attemptId: exam.attemptId },
      studentCookie,
    ),
  );
  assert.equal(delRes.status, 200);
  assert.equal((await delRes.json()).deleted, true);

  const getRes = await app.fetch(
    request("/api/exam/draft", undefined, studentCookie),
  );
  assert.equal((await getRes.json()).draft, null);
});

test("user_preferences validate inputs, merge partial updates, and isolate per account", async () => {
  const { app, teacherCookie, studentCookie } = await setupUsers();

  const initialRes = await app.fetch(
    request("/api/preferences", undefined, studentCookie),
  );
  assert.equal(initialRes.status, 200);
  assert.equal((await initialRes.json()).preferences, null);

  // Invalid values rejected.
  const invalidRes = await app.fetch(
    request("/api/preferences", { level: "Z9" }, studentCookie),
  );
  assert.equal(invalidRes.status, 400);

  // Valid partial updates merge.
  const save1 = await app.fetch(
    request("/api/preferences", { level: "B1", lang: "ru" }, studentCookie),
  );
  assert.equal(save1.status, 200);
  const p1 = (await save1.json()).preferences;
  assert.equal(p1.level, "B1");
  assert.equal(p1.lang, "ru");

  const save2 = await app.fetch(
    request("/api/preferences", { theme: "red-gold" }, studentCookie),
  );
  assert.equal(save2.status, 200);
  const p2 = (await save2.json()).preferences;
  assert.equal(p2.level, "B1");
  assert.equal(p2.lang, "ru");
  assert.equal(p2.theme, "red-gold");

  for (const nextTheme of ["christmas", "tet", "halloween"]) {
    const res = await app.fetch(
      request("/api/preferences", { theme: nextTheme }, studentCookie),
    );
    assert.equal(res.status, 200);
    assert.equal((await res.json()).preferences.theme, nextTheme);
  }

  // Teacher has separate preferences.
  const teacherGet = await app.fetch(
    request("/api/preferences", undefined, teacherCookie),
  );
  assert.equal((await teacherGet.json()).preferences, null);
});

test("/api/stats aggregates across all attempts per user", async () => {
  const { app, teacherCookie, studentCookie } = await setupUsers();

  for (const level of ["A1", "B1"]) {
    const startRes = await app.fetch(
      request(
        "/api/exam",
        {
          mode: "sample",
          level,
          topic: "Tổng hợp",
          count: 30,
          hints: false,
        },
        studentCookie,
      ),
    );
    const exam = await startRes.json();
    const answers = exam.questions.map(() => "");
    const gradeRes = await app.fetch(
      request("/api/grade", { token: exam.token, answers }, studentCookie),
    );
    assert.equal(gradeRes.status, 200);
  }

  const statsRes = await app.fetch(
    request("/api/stats", undefined, studentCookie),
  );
  assert.equal(statsRes.status, 200);
  const stats = await statsRes.json();
  assert.equal(stats.totalCount, 2);
  assert.equal(stats.activeDays, 1);
  assert.equal(stats.levelStats.find((s) => s.level === "A1").count, 1);
  assert.equal(stats.levelStats.find((s) => s.level === "B1").count, 1);
  assert.equal(stats.levelStats.find((s) => s.level === "C2").count, 0);

  // Teacher has 0 attempts.
  const teacherStats = await (
    await app.fetch(request("/api/stats", undefined, teacherCookie))
  ).json();
  assert.equal(teacherStats.totalCount, 0);
});
