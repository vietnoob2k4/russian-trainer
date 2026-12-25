import { test } from "node:test";
import assert from "node:assert/strict";
import service from "../src/lib/server/exam/exam-service.mjs";
import { bank } from "../src/lib/server/banks/question-bank.mjs";
const call = (path, body, env = {}) =>
  service.fetch(
    new Request("http://localhost:4173" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    env,
  );
const config = {
  level: "A1",
  topic: "Tổng hợp",
  fresh: true,
  count: 30,
  hints: true,
  mode: "sample",
};
test("sample flows all six levels: hidden answer keys, hints, scores and blank answers", async () => {
  for (const level of Object.keys(bank))
    for (const hints of [true, false])
      for (const count of [30, 40, 50]) {
        const r = await call("/api/exam", { ...config, level, hints, count });
        assert.equal(r.status, 200);
        const e = await r.json();
        assert.equal(e.questions.length, count);
        assert.equal(new Set(e.questions.map((q) => q.prompt)).size, count);
        for (const q of e.questions) {
          assert.equal("answer" in q, false);
          assert.equal("explanation" in q, false);
          assert.equal(q.hint !== null, hints);
          assert.equal(new Set(q.options).size, 4);
        }
        const answers = e.token.ids.map((id) => bank[level][id][2]);
        const grade = await (
          await call("/api/grade", { token: e.token, answers })
        ).json();
        assert.equal(grade.score, 100);
        const blank = await (
          await call("/api/grade", {
            token: e.token,
            answers: answers.map(() => ""),
          })
        ).json();
        assert.equal(blank.score, 0);
      }
});
test("reject malformed options, tokens, answers, origins and unavailable AI", async () => {
  assert.equal(
    (await call("/api/exam", { ...config, level: "D1" })).status,
    400,
  );
  for (const count of [5, 8, 29, 31, 51, "30"])
    assert.equal((await call("/api/exam", { ...config, count })).status, 400);
  assert.equal(
    (await call("/api/exam", { ...config, mode: "ai" })).status,
    503,
  );
  assert.equal(
    (await call("/api/exam", { ...config, topic: "Viết" })).status,
    400,
  );
  assert.equal(
    (
      await call("/api/grade", {
        token: { level: "A1", ids: [0, 0, 0, 0, 0] },
        answers: [],
      })
    ).status,
    400,
  );
  const request = new Request("http://localhost:4173/api/exam", {
    method: "POST",
    headers: { origin: "https://evil.example" },
    body: JSON.stringify(config),
  });
  assert.equal((await service.fetch(request)).status, 403);
});
test("AI generated exam is sealed, free-text grading accepts alternatives and rejects tampering", async () => {
  const originalFetch = globalThis.fetch;
  const env = {
    OPENAI_API_KEY: "unit-test-secret-not-real",
    EXAM_SECRET: "test-session-secret",
  };
  globalThis.fetch = async (url, opts) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    const request = JSON.parse(opts.body);
    assert.equal(request.store, false);
    const generation = request.text.format.schema.properties.questions;
    const input = JSON.parse(request.input);
    if (generation) assert.equal(input.count, 10);
    const payload = generation
      ? {
          title: "Practice",
          questions: Array.from({ length: input.count }, (_, id) => ({
            prompt: "Вопрос " + input.batch + "-" + id,
            context: "Текст ".repeat(350),
            type: id % 2 === 0 ? "writing" : "choice",
            options: id % 2 === 0 ? [] : ["A", "B", "C", "D"],
            answer: "A",
            alternatives: [],
            hint: "Подумайте",
            explanation: "Giải thích",
          })),
        }
      : {
          summary: "Góp ý",
          items: input.questions.map((q) => ({
            id: q.id,
            score: 80,
            feedback: "Dùng đúng cách.",
            correction: "Исправление",
          })),
        };
    return Response.json({
      status: "completed",
      output: [
        { content: [{ type: "output_text", text: JSON.stringify(payload) }] },
      ],
    });
  };
  try {
    for (const count of [30, 40, 50]) {
      const e = await (
        await call("/api/exam", { ...config, count, mode: "ai" }, env)
      ).json();
      assert.equal(e.questions.length, count);
      assert.equal(typeof e.token, "string");
      assert.ok(!e.token.includes("Giải thích"));
      assert.equal(
        (
          await call(
            "/api/grade",
            { token: e.token + "bad", answers: Array(count).fill("A") },
            env,
          )
        ).status,
        // A tampered token is the client's fault, not a server failure.
        400,
      );
      const result = await (
        await call(
          "/api/grade",
          {
            token: e.token,
            answers: Array.from({ length: count }, (_, id) =>
              e.questions[id].type === "writing" ? "Текст".repeat(1000) : "A",
            ),
          },
          env,
        )
      ).json();
      assert.equal(result.score, 90);
      assert.equal(
        result.items[e.questions.findIndex((q) => q.type === "writing")].score,
        80,
      );
      assert.equal(result.items.length, count);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});
test("network failure preserves retry and returns readable error", async () => {
  const f = globalThis.fetch;
  globalThis.fetch = async () => new Response("", { status: 429 });
  try {
    const r = await call(
      "/api/exam",
      { ...config, mode: "ai" },
      { OPENAI_API_KEY: "unit-test-only", EXAM_SECRET: "test-session-secret" },
    );
    assert.equal(r.status, 500);
    assert.match((await r.json()).error, /giới hạn tốc độ/);
  } finally {
    globalThis.fetch = f;
  }
});

test("practice checks reveal only the selected question; exam hides hints and blocks checking or incomplete submission", async () => {
  const env = { EXAM_SECRET: "test-session-secret" };
  const practiceResponse = await call(
    "/api/exam",
    { ...config, sessionMode: "practice" },
    env,
  );
  assert.equal(practiceResponse.status, 200);
  const practice = await practiceResponse.json();
  assert.equal(practice.sessionMode, "practice");
  assert.equal(typeof practice.token, "string");
  assert.ok(
    practice.questions.every((q) => !("answer" in q) && !("explanation" in q)),
  );
  const correct = bank.A1.find(
    (row) => row[0] === practice.questions[0].prompt,
  )[2];
  const wrong = practice.questions[0].options.find(
    (option) => option !== correct,
  );
  const checked = await (
    await call(
      "/api/check",
      { token: practice.token, questionId: 0, answer: correct },
      env,
    )
  ).json();
  assert.equal(checked.id, 0);
  assert.equal(checked.score, 100);
  assert.equal(checked.correction, correct);
  assert.ok(checked.feedback);
  assert.equal("items" in checked, false);
  const incorrect = await (
    await call(
      "/api/check",
      { token: practice.token, questionId: 0, answer: wrong },
      env,
    )
  ).json();
  assert.equal(incorrect.score, 0);
  assert.equal(incorrect.correction, correct);
  for (const questionId of [-1, 30, "0"])
    assert.equal(
      (
        await call(
          "/api/check",
          { token: practice.token, questionId, answer: correct },
          env,
        )
      ).status,
      400,
    );
  const exam = await (
    await call(
      "/api/exam",
      { ...config, sessionMode: "exam", hints: true },
      env,
    )
  ).json();
  assert.equal(exam.sessionMode, "exam");
  assert.ok(
    exam.questions.every(
      (q) => q.hint === null && !("answer" in q) && !("explanation" in q),
    ),
  );
  assert.equal(
    (
      await call(
        "/api/check",
        {
          token: exam.token,
          questionId: 0,
          answer: correct,
          sessionMode: "practice",
        },
        env,
      )
    ).status,
    403,
  );
  const incomplete = await call(
    "/api/grade",
    { token: exam.token, answers: Array(30).fill(" ") },
    env,
  );
  assert.equal(incomplete.status, 400);
  const blocked = await incomplete.json();
  assert.equal(blocked.code, "INCOMPLETE_EXAM");
  assert.equal("items" in blocked, false);
  assert.equal("score" in blocked, false);
  const answers = exam.questions.map(
    (q) => bank.A1.find((row) => row[0] === q.prompt)[2],
  );
  const graded = await (
    await call("/api/grade", { token: exam.token, answers }, env)
  ).json();
  assert.equal(graded.score, 100);
  assert.equal(graded.items.length, 30);
  assert.equal(
    (await call("/api/exam", { ...config, sessionMode: "invalid" }, env))
      .status,
    400,
  );
});
