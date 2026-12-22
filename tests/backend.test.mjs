import { test } from "node:test";
import assert from "node:assert/strict";
import service from "../src/lib/server/exam/exam-service.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";

import { fakeDatabase } from "./helpers/fake-database.mjs";

const configuration = {
  level: "A1",
  topic: "Tổng hợp",
  count: 50,
  hints: true,
  mode: "ai",
};

function request(
  path,
  { body, cookie, origin, method = body === undefined ? "GET" : "POST" } = {},
) {
  return new Request("http://localhost:4173" + path, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(origin ? { origin } : {}),
      "Content-Type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
function mockAI() {
  const counter = { generation: 0, grading: 0, gradedQuestions: 0 };
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    const api = JSON.parse(options.body),
      input = JSON.parse(api.input);
    let payload;
    if (api.text.format.schema.properties.questions) {
      counter.generation++;
      payload = {
        title: "Đề kiểm tra",
        questions: Array.from({ length: input.count }, (_, id) => ({
          prompt: `Вопрос ${(input.avoidPrompts?.length || 0) + (input.batch - 1) * 10 + id}`,
          context: "",
          type: id % 2 === 0 ? "writing" : "choice",
          options: id % 2 === 0 ? [] : ["A", "B", "C", "D"],
          answer: "A",
          alternatives: [],
          hint: "Gợi ý",
          explanation: "Giải thích",
        })),
      };
    } else {
      counter.grading++;
      counter.gradedQuestions += input.questions.length;
      payload = {
        summary: "Góp ý",
        items: input.questions.map((q) => ({
          id: q.id,
          score: 80,
          feedback: "Góp ý cụ thể",
          correction: "Исправление",
        })),
      };
    }
    return Response.json({
      status: "completed",
      output: [
        { content: [{ type: "output_text", text: JSON.stringify(payload) }] },
      ],
    });
  };
  return {
    counter,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

test("MongoDB sessions, persistence, exam and grade reuse avoid repeat AI requests", async () => {
  const data = fakeDatabase(),
    store = createExamStore(data.db, "e2e");
  const ai = mockAI();
  let closed = 0;
  const backend = createBackend({
    service,
    env: { OPENAI_API_KEY: "fake-key" },
    connect: async (username, password) => {
      assert.equal(username, "student");
      assert.equal(password, "special@:/#password");
      return {
        store,
        close: async () => {
          closed++;
        },
      };
    },
  });
  try {
    assert.equal(
      (await backend.fetch(request("/api/exam", { body: configuration })))
        .status,
      401,
    );
    assert.equal(
      (await backend.fetch(request("/api/exams", { body: {} }))).status,
      401,
    );
    const status = await (await backend.fetch(request("/api/status"))).json();
    assert.equal(status.dbConnected, false);
    const login = await backend.fetch(
      request("/api/db/connect", {
        body: { username: "student", password: "special@:/#password" },
      }),
    );
    assert.equal(login.status, 200);
    const setCookie = login.headers.get("set-cookie");
    assert.match(setCookie, /HttpOnly; SameSite=Strict/);
    assert.ok(!setCookie.includes("password"));
    const cookie = setCookie.split(";")[0];
    const connected = await (
      await backend.fetch(request("/api/status", { cookie }))
    ).json();
    assert.equal(connected.dbConnected, true);
    const makeExam = async (config = configuration) => {
      const response = await backend.fetch(
        request("/api/exam", { cookie, body: config }),
      );
      assert.equal(response.status, 200);
      return response.json();
    };
    const missing = await backend.fetch(
      request("/api/exam", { cookie, body: configuration }),
    );
    assert.equal(missing.status, 404);
    assert.equal(ai.counter.generation, 0);
    const first = await makeExam({ ...configuration, fresh: true });
    assert.equal(first.source, "ai");
    assert.equal(ai.counter.generation, 5);
    assert.equal(data.rows.exams.length, 1);
    assert.equal(
      data.rows.exams.find((row) => row.count === 50).questionIds.length,
      50,
    );
    assert.ok(
      first.questions.every((q) => !("answer" in q) && !("explanation" in q)),
    );
    const list = await (
      await backend.fetch(request("/api/exams", { cookie, body: {} }))
    ).json();
    assert.equal(list.exams.length, 1);
    assert.equal(list.exams[0].count, 50);
    assert.ok(list.exams[0].createdAt);
    assert.equal(list.exams[0].id, first.examId);
    assert.equal("questions" in list.exams[0], false);
    const selected = await makeExam({
      ...configuration,
      level: "C2",
      count: 30,
      examId: first.examId,
    });
    assert.equal(selected.examId, first.examId);
    assert.equal(selected.level, "A1");
    assert.equal(selected.questions.length, 50);
    assert.equal(ai.counter.generation, 5);
    assert.equal(
      (
        await backend.fetch(
          request("/api/exam", {
            cookie,
            body: { ...configuration, examId: "missing" },
          }),
        )
      ).status,
      404,
    );
    assert.equal(
      (
        await backend.fetch(
          request("/api/exam", {
            cookie,
            body: { ...configuration, examId: { $ne: null } },
          }),
        )
      ).status,
      400,
    );
    const answers = (exam) =>
      exam.questions.map((q) => (q.type === "writing" ? "Мой ответ" : "A"));
    const grade = async (exam, submitted = answers(exam)) => {
      const response = await backend.fetch(
        request("/api/grade", {
          cookie,
          body: { token: exam.token, answers: submitted },
        }),
      );
      assert.equal(response.status, 200);
      return response.json();
    };
    const firstGrade = await grade(first);
    assert.equal(firstGrade.score, 90);
    assert.equal(ai.counter.gradedQuestions, 25);
    const calls = ai.counter.grading;
    const repeatGrade = await grade(first);
    assert.equal(repeatGrade.score, 90);
    assert.equal(repeatGrade.cachedGrades, 0);
    assert.equal(ai.counter.grading, calls);
    const second = await makeExam();
    assert.equal(second.source, "database");
    assert.equal(ai.counter.generation, 5);
    await grade(second);
    assert.equal(
      ai.counter.grading,
      calls,
      "grading cache survives reordered question IDs",
    );
    const smaller = await makeExam({
      ...configuration,
      count: 30,
      hints: false,
    });
    assert.equal(smaller.questions.length, 30);
    assert.ok(smaller.questions.every((q) => q.hint === null));
    assert.equal(ai.counter.generation, 5);
    const third = await makeExam();
    const changed = answers(third),
      writingIndex = third.questions.findIndex((q) => q.type === "writing");
    changed[writingIndex] = "Совсем другой ответ";
    await grade(third, changed);
    assert.equal(
      ai.counter.gradedQuestions,
      26,
      "only changed answer needs AI",
    );
    assert.ok(data.rows.grades.every((row) => !("studentAnswer" in row)));
    await makeExam({ ...configuration, fresh: true });
    assert.equal(ai.counter.generation, 10);
    assert.equal(
      data.rows.exams.length,
      2,
      "new exams append without replacing older exams",
    );
    assert.equal(
      data.rows.questions.length,
      50,
      "matching content is shared across multiple exams",
    );
    assert.deepEqual(
      data.rows.exams[0].questionIds,
      data.rows.exams[1].questionIds,
    );
    const disconnected = await backend.fetch(
      request("/api/db/disconnect", { body: {}, cookie }),
    );
    assert.equal(disconnected.status, 200);
    assert.equal(closed, 1);
    assert.equal(
      (
        await backend.fetch(
          request("/api/exam", { body: configuration, cookie }),
        )
      ).status,
      401,
    );
  } finally {
    ai.restore();
    await backend.close();
  }
});

test("database failure blocks generation; concurrent requests generate once; failed save retries without generation", async () => {
  const data = fakeDatabase(),
    store = createExamStore(data.db, "coalescing"),
    criteria = { level: "B1", topic: "Viết", count: 30, fresh: true };
  let calls = 0;
  const generate = async () => {
    calls++;
    await new Promise((resolve) => setTimeout(resolve, 5));
    return [{ prompt: "Сочинение" }];
  };
  data.state.readError = true;
  await assert.rejects(store.getExam(criteria, generate), /MongoDB/);
  assert.equal(calls, 0);
  data.state.readError = false;
  await Promise.all(
    Array.from({ length: 5 }, () => store.getExam(criteria, generate)),
  );
  assert.equal(calls, 1);
  assert.equal(data.rows.exams.length, 1);
  data.state.writeError = true;
  const next = { ...criteria, topic: "Đọc hiểu" };
  await assert.rejects(store.getExam(next, generate), /MongoDB/);
  assert.equal(calls, 2);
  data.state.writeError = false;
  await store.getExam(next, generate);
  assert.equal(calls, 2);
});

test("saved exams work after backend restart and without an OpenAI API key", async () => {
  const data = fakeDatabase(),
    store = createExamStore(data.db, "offline-api");
  await store.getExam({ ...configuration, fresh: true }, async () =>
    Array.from({ length: 50 }, (_, id) => ({
      id,
      prompt: `Вопрос ${id}`,
      context: "",
      type: "choice",
      options: ["A", "B", "C", "D"],
      answer: "A",
      alternatives: [],
      hint: "Gợi ý",
      explanation: "Giải thích",
    })),
  );
  const backend = createBackend({
    service,
    env: {},
    connect: async () => ({
      store: createExamStore(data.db, "offline-api"),
      close: async () => {},
    }),
  });
  const ai = mockAI();
  try {
    const login = await backend.fetch(
        request("/api/db/connect", {
          body: { username: "student", password: "dummy" },
        }),
      ),
      cookie = login.headers.get("set-cookie").split(";")[0];
    const response = await backend.fetch(
      request("/api/exam", { cookie, body: configuration }),
    );
    assert.equal(response.status, 200);
    const exam = await response.json();
    assert.equal(exam.source, "database");
    const graded = await backend.fetch(
      request("/api/grade", {
        cookie,
        body: { token: exam.token, answers: Array(50).fill("A") },
      }),
    );
    assert.equal((await graded.json()).score, 100);
    assert.equal(ai.counter.generation, 0);
    assert.equal(ai.counter.grading, 0);
  } finally {
    ai.restore();
    await backend.close();
  }
});

test("login validates inputs and origin, redacts failures, rate limits and expires sessions", async () => {
  let time = 0,
    closed = 0;
  const backend = createBackend({
    service,
    env: {},
    now: () => time,
    connect: async (username) => {
      if (username === "bad") throw Error("secret-connection-password");
      return {
        store: {},
        close: async () => {
          closed++;
        },
      };
    },
  });
  try {
    assert.equal(
      (
        await backend.fetch(
          request("/api/db/connect", {
            body: { username: "a", password: "b" },
            origin: "https://evil.example",
          }),
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await backend.fetch(
          request("/api/db/connect", {
            body: { username: { $ne: null }, password: "a" },
          }),
        )
      ).status,
      400,
    );
    const failed = await backend.fetch(
      request("/api/db/connect", {
        body: { username: "bad", password: "secret" },
      }),
    );
    assert.equal(failed.status, 503);
    assert.ok(!(await failed.text()).includes("secret"));
    const login = await backend.fetch(
        request("/api/db/connect", {
          body: { username: "good", password: "secret" },
        }),
      ),
      cookie = login.headers.get("set-cookie").split(";")[0];
    assert.equal(login.status, 200);
    time = 4 * 60 * 60 * 1000 + 1;
    const expired = await (
      await backend.fetch(request("/api/status", { cookie }))
    ).json();
    assert.equal(expired.dbConnected, false);
    assert.equal(closed, 1);
    for (let i = 0; i < 6; i++)
      await backend.fetch(
        request("/api/db/connect", {
          body: { username: "bad", password: "secret" },
        }),
      );
    assert.equal(
      (
        await backend.fetch(
          request("/api/db/connect", {
            body: { username: "bad", password: "secret" },
          }),
        )
      ).status,
      429,
    );
  } finally {
    await backend.close();
  }
});

test("only explicit fresh requests generate; saved-only misses never fall back to AI", async () => {
  const data = fakeDatabase(),
    store = createExamStore(data.db, "explicit-new");
  const requested = [];
  const generate = async (count) => {
    requested.push(count);
    return Array.from({ length: count }, (_, id) => ({
      prompt: `Вопрос ${id}`,
    }));
  };
  await assert.rejects(
    store.getExam({ ...configuration, count: 30 }, generate),
    { code: "NO_SAVED_EXAM" },
  );
  assert.deepEqual(requested, []);
  await store.getExam({ ...configuration, count: 30, fresh: true }, generate);
  await assert.rejects(store.getExam(configuration, generate), {
    code: "NO_SAVED_EXAM",
  });
  assert.deepEqual(requested, [30]);
  const larger = await store.getExam(
    { ...configuration, fresh: true },
    generate,
  );
  assert.deepEqual(requested, [30, 50]);
  assert.equal(larger.questions.length, 50);
  await store.getExam({ ...configuration, count: 40 }, generate);
  assert.deepEqual(requested, [30, 50]);
  await store.getExam({ ...configuration, fresh: true }, generate);
  assert.deepEqual(requested, [30, 50, 50]);
  assert.equal(data.rows.exams.length, 3);
});

test("saved exam list paginates newest first, shows metadata only, and propagates DB errors", async () => {
  const data = fakeDatabase(),
    store = createExamStore(data.db, "list-pages");
  for (let index = 0; index < 23; index++)
    data.rows.exams.push({
      _id: `id-${index}`,
      version: 1,
      level: "A2",
      topic: "Tổng hợp",
      count: 40,
      createdAt: new Date(2026, 0, index + 1),
      questions: [{ answer: "private", explanation: "private" }],
    });
  const first = await store.listExams();
  const second = await store.listExams(20);
  assert.equal(first.exams.length, 20);
  assert.equal(first.hasMore, true);
  assert.equal(first.exams[0].id, "id-22");
  assert.equal(second.exams.length, 3);
  assert.equal(second.hasMore, false);
  assert.equal(second.exams[2].id, "id-0");
  assert.equal(
    new Set([...first.exams, ...second.exams].map((exam) => exam.id)).size,
    23,
  );
  assert.ok(
    first.exams.every(
      (exam) =>
        exam.count === 40 &&
        exam.createdAt &&
        !("questions" in exam) &&
        !("answer" in exam),
    ),
  );
  data.state.readError = true;
  await assert.rejects(store.listExams(), /MongoDB/);
});

test("seeding stores six 50-question sample exams once, lists dates and grades without AI", async () => {
  const data = fakeDatabase(),
    store = createExamStore(data.db, "seed");
  const backend = createBackend({
    service,
    env: {},
    connect: async () => ({ store, close: async () => {} }),
  });
  const ai = mockAI();
  try {
    assert.equal(
      (await backend.fetch(request("/api/exams/seed", { body: {} }))).status,
      401,
    );
    const login = await backend.fetch(
        request("/api/db/connect", {
          body: { username: "student", password: "dummy" },
        }),
      ),
      cookie = login.headers.get("set-cookie").split(";")[0];
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await backend.fetch(
        request("/api/exams/seed", { body: {}, cookie }),
      );
      assert.equal(response.status, 200);
      assert.equal((await response.json()).seeded, 6);
    }
    assert.equal(data.rows.exams.length, 6);
    const list = await (
      await backend.fetch(request("/api/exams", { body: {}, cookie }))
    ).json();
    assert.equal(list.exams.length, 6);
    for (const entry of list.exams) {
      assert.equal(entry.count, 50);
      assert.ok(entry.createdAt);
      assert.equal(entry.origin, "sample");
      assert.match(entry.title, /Đề mẫu/);
      const opened = await backend.fetch(
        request("/api/exam", {
          cookie,
          body: { ...configuration, examId: entry.id },
        }),
      );
      assert.equal(opened.status, 200);
      const exam = await opened.json();
      assert.equal(exam.mode, "sample");
      assert.equal(exam.level, entry.level);
      assert.equal(exam.questions.length, 50);
      assert.ok(exam.questions.every((q) => !("answer" in q)));
      const original = data.rows.exams.find((row) => row._id === entry.id);
      const originalQuestions = original.questionIds.map(
        (id) => data.rows.questions.find((q) => q._id === id).content,
      );
      assert.equal(new Set(originalQuestions.map((q) => q.prompt)).size, 50);
      const answers = exam.questions.map(
        (q) => originalQuestions.find((row) => row.prompt === q.prompt).answer,
      );
      const grade = await (
        await backend.fetch(
          request("/api/grade", {
            cookie,
            body: { token: exam.token, answers },
          }),
        )
      ).json();
      assert.equal(grade.score, 100);
    }
    assert.equal(ai.counter.generation, 0);
    assert.equal(ai.counter.grading, 0);
  } finally {
    ai.restore();
    await backend.close();
  }
});

const questionSet = () =>
  Array.from({ length: 30 }, (_, id) => ({
    id,
    prompt: `Вопрос ${id}`,
    context: "",
    type: "choice",
    options: ["A", "B", "C", "D"],
    answer: "A",
    alternatives: [],
    hint: "Gợi ý",
    explanation: "Giải thích",
  }));
test("legacy migration backs up originals, shares immutable questions, preserves date/order, and is resumable", async () => {
  const data = fakeDatabase(),
    store = createExamStore(data.db, "migration");
  const createdAt = new Date("2026-12-07T07:30:00Z");
  const original = {
    _id: "legacy",
    version: 1,
    level: "A1",
    topic: "Tổng hợp",
    count: 30,
    createdAt,
    questions: questionSet(),
  };
  data.rows.exams.push(structuredClone(original), {
    ...structuredClone(original),
    _id: "legacy-copy",
    questions: questionSet().reverse(),
  });
  const result = await store.initialize();
  assert.equal(result.migratedExams, 2);
  assert.equal(data.rows.questions.length, 30);
  assert.equal(data.rows.exams_legacy_backup.length, 2);
  for (const row of data.rows.exams) {
    assert.equal("questions" in row, false);
    assert.equal(row.schemaVersion, 2);
    assert.equal(row.questionIds.length, 30);
    assert.deepEqual(row.createdAt, createdAt);
  }
  assert.deepEqual(data.rows.exams_legacy_backup[0], original);
  assert.deepEqual(
    data.rows.exams[0].questionIds,
    [...data.rows.exams[1].questionIds].reverse(),
  );
  assert.deepEqual(
    (await store.getExam({ ...configuration, examId: "legacy" })).questions.map(
      (q) => q.prompt,
    ),
    original.questions.map((q) => q.prompt),
  );
  assert.equal((await store.initialize()).migratedExams, 0);
  assert.equal(data.rows.questions.length, 30);
});

test("migration write failure keeps embedded data and can resume without duplication", async () => {
  for (const failedCollection of [
    "questions",
    "exams_legacy_backup",
    "exams",
  ]) {
    const data = fakeDatabase(),
      store = createExamStore(data.db, "migration-failure-" + failedCollection);
    const original = {
      _id: "original",
      version: 1,
      level: "A1",
      topic: "Tổng hợp",
      count: 30,
      createdAt: new Date(),
      questions: questionSet(),
    };
    data.rows.exams.push(structuredClone(original));
    data.state.failWritesTo = failedCollection;
    await assert.rejects(store.initialize());
    assert.deepEqual(data.rows.exams[0], original);
    data.state.failWritesTo = null;
    await store.initialize();
    assert.equal(data.rows.questions.length, 30);
    assert.equal(data.rows.exams_legacy_backup.length, 1);
    assert.equal("questions" in data.rows.exams[0], false);
  }
});

test("changed question content creates a new revision, preserves old exams, and missing references fail explicitly", async () => {
  const data = fakeDatabase(),
    store = createExamStore(data.db, "question-revisions");
  const first = await store.getExam(
    { ...configuration, count: 30, fresh: true },
    async () => questionSet(),
  );
  const modified = questionSet();
  modified[0].explanation = "Giải thích đã sửa";
  const second = await store.getExam(
    { ...configuration, count: 30, fresh: true },
    async () => modified,
  );
  assert.equal(data.rows.questions.length, 31);
  const older = await store.getExam({ ...configuration, examId: first.id });
  const newer = await store.getExam({ ...configuration, examId: second.id });
  assert.equal(older.questions[0].explanation, "Giải thích");
  assert.equal(newer.questions[0].explanation, "Giải thích đã sửa");
  data.rows.questions.splice(
    data.rows.questions.findIndex(
      (q) => q._id === data.rows.exams[0].questionIds[0],
    ),
    1,
  );
  await assert.rejects(
    store.getExam({ ...configuration, examId: first.id }),
    /thiếu câu hỏi/,
  );
});

test("the same stored exam supports both modes without creating DB duplicates or calling AI", async () => {
  const data = fakeDatabase(),
    store = createExamStore(data.db, "two-modes");
  const backend = createBackend({
      service,
      env: {},
      connect: async () => ({ store, close: async () => {} }),
    }),
    ai = mockAI();
  try {
    const login = await backend.fetch(
        request("/api/db/connect", {
          body: { username: "student", password: "dummy" },
        }),
      ),
      cookie = login.headers.get("set-cookie").split(";")[0];
    await backend.fetch(request("/api/exams/seed", { cookie, body: {} }));
    const examId = "sample-v1-A1";
    const open = async (sessionMode) =>
      (
        await backend.fetch(
          request("/api/exam", {
            cookie,
            body: { ...configuration, sessionMode, examId },
          }),
        )
      ).json();
    const practice = await open("practice");
    const exam = await open("exam");
    assert.equal(practice.examId, exam.examId);
    assert.equal(practice.questions.length, 50);
    assert.equal(exam.questions.length, 50);
    assert.equal(
      (
        await backend.fetch(
          request("/api/check", {
            cookie,
            body: {
              token: practice.token,
              questionId: 0,
              answer: practice.questions[0].options[0],
            },
          }),
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await backend.fetch(
          request("/api/check", {
            cookie,
            body: {
              token: exam.token,
              questionId: 0,
              answer: exam.questions[0].options[0],
            },
          }),
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await backend.fetch(
          request("/api/grade", {
            cookie,
            body: { token: exam.token, answers: Array(50).fill("") },
          }),
        )
      ).status,
      400,
    );
    const answers = exam.questions.map(
      (question) =>
        data.rows.questions.find(
          (row) => row.content.prompt === question.prompt,
        ).content.answer,
    );
    const graded = await (
      await backend.fetch(
        request("/api/grade", { cookie, body: { token: exam.token, answers } }),
      )
    ).json();
    assert.equal(graded.score, 100);
    assert.equal(data.rows.exams.length, 6);
    assert.equal(data.rows.questions.length, 300);
    assert.equal(ai.counter.generation, 0);
    assert.equal(ai.counter.grading, 0);
  } finally {
    ai.restore();
    await backend.close();
  }
});

test("practice free-text checks use the grading cache and final submission grades only unchecked answers", async () => {
  const data = fakeDatabase(),
    store = createExamStore(data.db, "practice-free-text");
  const backend = createBackend({
      service,
      env: { OPENAI_API_KEY: "fake-key" },
      connect: async () => ({ store, close: async () => {} }),
    }),
    ai = mockAI();
  try {
    const login = await backend.fetch(
        request("/api/db/connect", {
          body: { username: "student", password: "dummy" },
        }),
      ),
      cookie = login.headers.get("set-cookie").split(";")[0];
    const exam = await (
      await backend.fetch(
        request("/api/exam", {
          cookie,
          body: {
            ...configuration,
            count: 30,
            fresh: true,
            sessionMode: "practice",
          },
        }),
      )
    ).json();
    const questionId = exam.questions.findIndex((q) => q.type === "writing");
    const check = () =>
      backend.fetch(
        request("/api/check", {
          cookie,
          body: { token: exam.token, questionId, answer: "Мой ответ" },
        }),
      );
    const response = await check();
    assert.equal(response.status, 200);
    const checked = await response.json();
    assert.equal(checked.id, questionId);
    assert.equal(checked.score, 80);
    assert.equal(ai.counter.gradedQuestions, 1);
    await check();
    assert.equal(ai.counter.gradedQuestions, 1);
    const answers = exam.questions.map((q) =>
      q.type === "choice" ? "A" : "Мой ответ",
    );
    const graded = await (
      await backend.fetch(
        request("/api/grade", { cookie, body: { token: exam.token, answers } }),
      )
    ).json();
    assert.equal(graded.score, 90);
    assert.equal(graded.cachedGrades, 1);
    assert.equal(ai.counter.gradedQuestions, 15);
  } finally {
    ai.restore();
    await backend.close();
  }
});

test("random exams reuse distinct questions without AI; submissions persist and history survives restart with account isolation", async () => {
  const data = fakeDatabase(),
    ai = mockAI();
  const connect = async (username) => ({
    store: createExamStore(data.db, username),
    close: async () => {},
  });
  let backend = createBackend({ service, env: {}, connect });
  const login = async (username) => {
    const response = await backend.fetch(
      request("/api/db/connect", { body: { username, password: "dummy" } }),
    );
    assert.equal(response.status, 200);
    return response.headers.get("set-cookie").split(";")[0];
  };
  try {
    let cookie = await login("alice");
    await backend.fetch(request("/api/exams/seed", { cookie, body: {} }));
    assert.equal(
      (await backend.fetch(request("/api/history", { body: {} }))).status,
      401,
    );
    const response = await backend.fetch(
      request("/api/exam", {
        cookie,
        body: {
          ...configuration,
          count: 30,
          random: true,
          sessionMode: "practice",
        },
      }),
    );
    assert.equal(response.status, 200);
    const exam = await response.json();
    assert.equal(exam.source, "random");
    assert.equal(exam.questions.length, 30);
    assert.equal(new Set(exam.questions.map((q) => q.prompt)).size, 30);
    assert.ok(exam.questions.every((question) => !("answer" in question)));
    const ids = data.rows.exams.find(
      (row) => row._id === "sample-v1-A1",
    ).questionIds;
    const pool = data.rows.questions.filter((row) => ids.includes(row._id));
    assert.ok(
      exam.questions.every((q) =>
        pool.some((row) => row.content.prompt === q.prompt),
      ),
    );
    assert.equal(data.rows.exams.length, 6);
    assert.equal(data.rows.questions.length, 300);
    assert.equal(data.rows.attempts.length, 0);
    const insufficient = await backend.fetch(
      request("/api/exam", {
        cookie,
        body: { ...configuration, count: 30, random: true, topic: "Viết" },
      }),
    );
    assert.equal(insufficient.status, 422);
    assert.equal(
      (
        await backend.fetch(
          request("/api/exam", {
            cookie,
            body: { ...configuration, random: true, fresh: true },
          }),
        )
      ).status,
      400,
    );
    const answers = exam.questions.map(
      (q) => pool.find((row) => row.content.prompt === q.prompt).content.answer,
    );
    const submitted = await backend.fetch(
      request("/api/grade", { cookie, body: { token: exam.token, answers } }),
    );
    assert.equal(submitted.status, 200);
    const result = await submitted.json();
    assert.equal(result.score, 100);
    assert.equal(result.historySaved, true);
    assert.equal(result.attemptId, exam.attemptId);
    assert.equal(data.rows.attempts.length, 1);
    const repeated = await (
      await backend.fetch(
        request("/api/grade", { cookie, body: { token: exam.token, answers } }),
      )
    ).json();
    assert.equal(repeated.score, 100);
    assert.equal(data.rows.attempts.length, 1);
    assert.equal(
      (
        await backend.fetch(
          request("/api/grade", {
            cookie,
            body: { token: exam.token, answers: answers.map(() => "wrong") },
          }),
        )
      ).status,
      409,
    );
    const history = await (
      await backend.fetch(request("/api/history", { cookie, body: {} }))
    ).json();
    assert.equal(history.attempts.length, 1);
    assert.equal(history.attempts[0].count, 30);
    assert.equal(history.attempts[0].source, "random");
    assert.ok(history.attempts[0].date);
    assert.ok(history.attempts[0].seconds >= 0);
    assert.equal("answers" in history.attempts[0], false);
    await backend.close();
    backend = createBackend({ service, env: {}, connect });
    cookie = await login("alice");
    const detail = await (
      await backend.fetch(
        request("/api/history/detail", {
          cookie,
          body: { id: exam.attemptId },
        }),
      )
    ).json();
    assert.deepEqual(detail.answers, answers);
    assert.deepEqual(detail.exam.questions, exam.questions);
    assert.equal(detail.result.score, 100);
    assert.equal(detail.result.items.length, 30);
    assert.equal("owner" in detail, false);
    const otherCookie = await login("bob");
    const other = await (
      await backend.fetch(
        request("/api/history", { cookie: otherCookie, body: {} }),
      )
    ).json();
    assert.equal(other.attempts.length, 0);
    assert.equal(
      (
        await backend.fetch(
          request("/api/history/detail", {
            cookie: otherCookie,
            body: { id: exam.attemptId },
          }),
        )
      ).status,
      404,
    );
    assert.equal(
      (
        await backend.fetch(
          request("/api/history/detail", {
            cookie,
            body: { id: { $ne: null } },
          }),
        )
      ).status,
      400,
    );
    assert.equal(
      (
        await backend.fetch(
          request("/api/history", { cookie, body: { offset: -1 } }),
        )
      ).status,
      400,
    );
    assert.equal(ai.counter.generation, 0);
    assert.equal(ai.counter.grading, 0);
  } finally {
    ai.restore();
    await backend.close();
  }
});

test("Next route backend bounds request streams even without Content-Length", async () => {
  let dispatched = 0;
  const backend = createBackend({
    service: {
      fetch() {
        dispatched++;
        return new Response("{}");
      },
    },
  });
  try {
    const oversized = new Request("http://localhost:4173/api/exam", {
      method: "POST",
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(1500001));
          controller.close();
        },
      }),
      duplex: "half",
    });
    assert.equal((await backend.fetch(oversized)).status, 413);
    assert.equal(dispatched, 0);
    const valid = new Request("http://localhost:4173/api/exam", {
      method: "POST",
      body: JSON.stringify({ mode: "sample" }),
    });
    assert.equal((await backend.fetch(valid)).status, 200);
    assert.equal(dispatched, 1);
  } finally {
    await backend.close();
  }
});

test("NextRequest public origin is preserved when buffering the body", async () => {
  class PublicRequest extends Request {
    get url() {
      return "http://localhost:4173/api/exam";
    }
  }
  const backend = createBackend({
    service: {
      fetch(request) {
        return new Response(request.url);
      },
    },
  });
  try {
    const request = new PublicRequest("http://127.0.0.1:4173/api/exam", {
      method: "POST",
      headers: { origin: "http://localhost:4173" },
      body: JSON.stringify({ mode: "sample" }),
    });
    const response = await backend.fetch(request);
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "http://localhost:4173/api/exam");
  } finally {
    await backend.close();
  }
});
