import { test } from "node:test";
import assert from "node:assert/strict";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import { computeStreak } from "../src/lib/server/db/exam-store.mjs";
import { bank } from "../src/lib/server/banks/question-bank.mjs";
import service from "../src/lib/server/exam/exam-service.mjs";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const credentials = {
  teacher: { username: "teacher", password: "test-teacher-password" },
  student: { username: "student", password: "test-student-password" },
};
const SECRET = "phase1-test-secret";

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
  const { db } = fakeDatabase();
  const accounts = createAccountStore(db, now);
  const connection = {
    accounts,
    store: createExamStore(db),
    forUser: (id) => createExamStore(db, `app-user:${id}`),
    close: async () => {},
  };
  const app = createBackend({
    service,
    env: { EXAM_SECRET: SECRET },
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
  const teacherCookie = cookieOf(
    await app.fetch(
      request("/api/auth/login", {
        username: "author1",
        password: "author-test-password",
      }),
    ),
  );
  const studentCookie = cookieOf(
    await app.fetch(request("/api/auth/login", credentials.student)),
  );
  return { app, teacherCookie, studentCookie };
}

test("computeStreak handles empty, active, yesterday, broken and longest runs", () => {
  const nowMs = Date.parse("2026-12-25T03:00:00Z"); // 2026-12-25 10:00 VN
  assert.deepEqual(computeStreak([], nowMs), { streak: 0, longestStreak: 0 });
  assert.deepEqual(
    computeStreak(["2026-12-20", "2026-12-21", "2026-12-22"], nowMs),
    { streak: 0, longestStreak: 3 },
  );
  assert.deepEqual(
    computeStreak(
      ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-24"],
      nowMs,
    ),
    { streak: 1, longestStreak: 4 },
  );
  assert.deepEqual(
    computeStreak(
      ["2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-25"],
      nowMs,
    ),
    { streak: 4, longestStreak: 4 },
  );
});

test("quick 10-question mode and preferences timeLimitMinutes work cleanly", async () => {
  const { app, studentCookie } = await setupUsers();

  const prefRes = await app.fetch(
    request(
      "/api/preferences",
      { count: 10, timeLimitMinutes: 30, sessionMode: "exam" },
      studentCookie,
    ),
  );
  assert.equal(prefRes.status, 200);
  const savedPrefs = (await prefRes.json()).preferences;
  assert.equal(savedPrefs.count, 10);
  assert.equal(savedPrefs.timeLimitMinutes, 30);

  const badPref = await app.fetch(
    request("/api/preferences", { timeLimitMinutes: 99 }, studentCookie),
  );
  assert.equal(badPref.status, 400);

  const examRes = await app.fetch(
    request(
      "/api/exam",
      {
        mode: "sample",
        level: "A1",
        topic: "Tổng hợp",
        count: 10,
        hints: false,
        sessionMode: "exam",
        timeLimitMinutes: 20,
      },
      studentCookie,
    ),
  );
  assert.equal(examRes.status, 200);
  const exam = await examRes.json();
  assert.equal(exam.questions.length, 10);
  assert.equal(exam.timeLimitMinutes, 20);
  assert.ok(Number.isFinite(exam.deadlineAt));
  assert.ok(exam.deadlineAt > exam.startedAt);

  // Submitting incomplete exam before deadline is blocked.
  const incompleteRes = await app.fetch(
    request(
      "/api/grade",
      { token: exam.token, answers: Array(10).fill("") },
      studentCookie,
    ),
  );
  assert.equal(incompleteRes.status, 400);
  assert.equal((await incompleteRes.json()).code, "INCOMPLETE_EXAM");

  // Once deadline has passed, incomplete exam submission is accepted so blanks score 0.
  const realNow = Date.now;
  try {
    Date.now = () => exam.deadlineAt + 1000;
    const forcedRes = await app.fetch(
      request(
        "/api/grade",
        { token: exam.token, answers: Array(10).fill("") },
        studentCookie,
      ),
    );
    assert.equal(forcedRes.status, 200);
    assert.equal((await forcedRes.json()).score, 0);
  } finally {
    Date.now = realNow;
  }
});

test("mistake notebook collects, filters, isolates and clears mastered mistakes", async () => {
  const { app, teacherCookie, studentCookie } = await setupUsers();

  const startRes = await app.fetch(
    request(
      "/api/exam",
      {
        mode: "sample",
        level: "A1",
        topic: "Tổng hợp",
        count: 10,
        hints: true,
        sessionMode: "practice",
      },
      studentCookie,
    ),
  );
  const exam = await startRes.json();
  // Answer first 7 right, leave last 3 blank (wrong).
  const answers = exam.questions.map((q, idx) =>
    idx < 7 ? bank.A1.find((row) => row[0] === q.prompt)[2] : "",
  );
  const gradeRes = await app.fetch(
    request("/api/grade", { token: exam.token, answers }, studentCookie),
  );
  assert.equal(gradeRes.status, 200);
  assert.equal((await gradeRes.json()).score, 70);

  // Teacher sees no mistakes from student.
  const teacherMistakes = await (
    await app.fetch(request("/api/mistakes", {}, teacherCookie))
  ).json();
  assert.equal(teacherMistakes.total, 0);

  // Student sees 3 mistakes and updated stats.
  const stats = await (
    await app.fetch(request("/api/stats", undefined, studentCookie))
  ).json();
  assert.equal(stats.mistakeCount, 3);
  assert.equal(stats.streak, 1);
  assert.equal(stats.longestStreak, 1);
  assert.equal(stats.todayCount, 1);
  assert.equal(stats.todayQuestions, 10);
  assert.ok(
    stats.skillStats.some((s) => s.skill === "language" && s.graded === 10),
  );

  const list = await (
    await app.fetch(request("/api/mistakes", {}, studentCookie))
  ).json();
  assert.equal(list.total, 3);
  assert.equal(list.summary.total, 3);
  assert.equal(list.mistakes[0].wrongCount, 1);
  assert.ok(list.mistakes[0].correction);

  // Filtering by non-matching level yields 0.
  const filtered = await (
    await app.fetch(request("/api/mistakes", { level: "C2" }, studentCookie))
  ).json();
  assert.equal(filtered.total, 0);

  // Start a mistake review exam: answers must stay hidden.
  const reviewRes = await app.fetch(
    request(
      "/api/exam",
      {
        mode: "mistakes",
        level: "A1",
        count: 10,
        hints: true,
        sessionMode: "practice",
      },
      studentCookie,
    ),
  );
  assert.equal(reviewRes.status, 200);
  const review = await reviewRes.json();
  assert.equal(review.source, "mistakes");
  assert.equal(review.questions.length, 3);
  for (const q of review.questions) {
    assert.equal("answer" in q, false);
    assert.equal("explanation" in q, false);
  }

  // Answer all 3 mistakes correctly -> mistake list clears!
  const fixAnswers = review.questions.map(
    (q) => bank.A1.find((row) => row[0] === q.prompt)[2],
  );
  const fixGrade = await app.fetch(
    request(
      "/api/grade",
      { token: review.token, answers: fixAnswers },
      studentCookie,
    ),
  );
  assert.equal(fixGrade.status, 200);
  assert.equal((await fixGrade.json()).score, 100);

  const after = await (
    await app.fetch(request("/api/mistakes", {}, studentCookie))
  ).json();
  assert.equal(after.total, 0);

  const statsAfter = await (
    await app.fetch(request("/api/stats", undefined, studentCookie))
  ).json();
  assert.equal(statsAfter.mistakeCount, 0);
  assert.equal(statsAfter.todayCount, 2);
  assert.equal(statsAfter.todayQuestions, 13);
});
