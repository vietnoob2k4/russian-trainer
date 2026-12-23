import { test } from "node:test";
import assert from "node:assert/strict";
import {
  skillsBank,
  selectSkillsQuestions,
} from "../src/lib/server/banks/skills-bank.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import {
  prepareQuestionMedia,
  synthesizeRussian,
} from "../src/lib/server/media/exercise-media.mjs";
import { seal } from "../src/lib/server/exam/exam-tokens.mjs";
import { gradeQuestions } from "../src/lib/server/exam/grading.mjs";
import {
  profiles,
  isChoice,
  isOpen,
} from "../src/lib/shared/exercise-types.js";
import service from "../src/lib/server/exam/exam-service.mjs";
import { fakeDatabase } from "./helpers/fake-database.mjs";
const config = {
  level: "A1",
  count: 30,
  profile: "mixed",
  topic: "Tổng hợp",
  mode: "sample",
  hints: true,
};
const call = (path, body, env) =>
  service.fetch(
    new Request("http://localhost:4173" + path, {
      method: "POST",
      body: JSON.stringify(body),
    }),
    env,
  );

test("50 curated questions at each CEFR level cover 12 exercise types; 30-question selection retains all skills", () => {
  for (const level of ["A1", "A2", "B1", "B2", "C1", "C2"]) {
    const bank = skillsBank(level);
    assert.equal(bank.length, 50);
    assert.equal(new Set(bank.map((q) => q.type)).size, 12);
    for (const count of [30, 40, 50]) {
      const selected = selectSkillsQuestions(level, "mixed", count);
      assert.equal(selected.length, count);
      assert.equal(new Set(selected.map((q) => q.type)).size, 12);
      for (const q of selected) {
        assert.ok(q.answer);
        if (isChoice(q)) {
          assert.equal(q.options.length, 4);
          assert.ok(q.options.includes(q.answer));
        }
        if (q.type === "reading_choice" || q.type === "reading_short")
          assert.ok(q.context.length > 50);
        if (q.type === "dictation" || q.type === "listening_choice") {
          assert.ok(q.audioText);
          assert.equal(q.context, "");
        }
        if (q.type === "ordering") assert.ok(q.tokens.length >= 2);
      }
    }
  }
});

test("media is stored once, shared across questions, and old question revisions are unchanged", async () => {
  const fake = fakeDatabase(),
    store = createExamStore(fake.db);
  await store.initialize();
  let syntheses = 0;
  const items = skillsBank("A1");
  const options = {
    synthesize: async () => {
      syntheses++;
      return Buffer.from("RIFF-test-audio");
    },
  };
  const prepared = await prepareQuestionMedia(items, store, options);
  await prepareQuestionMedia(items, store, options);
  assert.equal(syntheses, 6);
  assert.equal(fake.rows.assets.length, 16);
  await store.seedExams([
    {
      seedId: "skills-v1-A1",
      level: "A1",
      topic: "Tổng hợp",
      profile: "mixed",
      count: 50,
      title: "Bốn kỹ năng · A1",
      questions: prepared,
      types: [...new Set(prepared.map((q) => q.type))],
    },
  ]);
  const saved = await store.getExam(
    { ...config, count: 50, examId: "skills-v1-A1" },
    () => {
      throw Error("No AI");
    },
  );
  assert.equal(saved.questions.filter((q) => q.audioId).length, 8);
  assert.equal(saved.questions.filter((q) => q.imageId).length, 10);
  assert.deepEqual(
    saved.questions.find((q) => q.type === "ordering").tokens,
    items.find((q) => q.type === "ordering").tokens,
  );
  const random = await store.getRandomExam({
    ...config,
    profile: "grammar",
    count: 10,
  });
  assert.ok(
    random.questions.every((q) => profiles.grammar.types.includes(q.type)),
  );
  assert.equal((await store.listExams()).exams[0].profile, "mixed");
});

test("mixed sample API hides audio scripts, answer keys and scene identifiers, and exam cannot check early", async () => {
  const fake = fakeDatabase(),
    store = createExamStore(fake.db);
  await store.initialize();
  // Actual local synthesis is used here: no OpenAI/network required.
  const env = { EXAM_SECRET: "test-secret", EXAM_STORE: store };
  const response = await call("/api/exam", config, env);
  assert.equal(response.status, 200);
  const exam = await response.json();
  assert.equal(exam.questions.length, 30);
  for (const q of exam.questions) {
    assert.equal("audioText" in q, false);
    assert.equal("imageScene" in q, false);
    assert.equal("answer" in q, false);
    assert.equal("explanation" in q, false);
  }
  const audio = exam.questions.find((q) => q.audioId);
  const resource = await service.fetch(
    new Request("http://localhost:4173/api/assets/" + audio.audioId),
    env,
  );
  assert.equal(resource.status, 200);
  assert.equal(resource.headers.get("content-type"), "audio/wav");
  assert.equal(
    Buffer.from(await resource.arrayBuffer())
      .subarray(0, 4)
      .toString(),
    "RIFF",
  );
  const test = await (
    await call("/api/exam", { ...config, sessionMode: "exam" }, env)
  ).json();
  assert.ok(test.questions.every((q) => !q.hint));
  assert.equal(
    (
      await call(
        "/api/check",
        { token: test.token, questionId: 0, answer: "x" },
        env,
      )
    ).status,
    403,
  );
});

test("closed types never call AI; open reference questions stay unscored rather than falsely scoring zero", async () => {
  const bank = skillsBank("A1");
  const types = [
    "grammar",
    "cloze",
    "image_word",
    "dictation",
    "ordering",
    "listening_choice",
    "writing",
    "speaking",
  ];
  const questions = types.map((type, id) => ({
    ...bank.find((q) => q.type === type),
    id,
  }));
  const original = globalThis.fetch;
  globalThis.fetch = () => {
    throw Error("Unexpected AI");
  };
  try {
    const result = await gradeQuestions(
      { level: "A1", mode: "ai", questions },
      questions.map((q) => (isOpen(q) ? "Мой ответ" : q.answer)),
      {},
    );
    assert.equal(result.score, 100);
    assert.equal(result.pendingReview, 2);
    assert.equal(result.gradedCount, 6);
    assert.equal(result.items.at(-1).score, null);
    assert.equal(result.skillScores.speaking.score, null);
    const incorrect = await gradeQuestions(
      { level: "A1", mode: "ai", questions: questions.slice(0, 6) },
      Array(6).fill("ошибка"),
      {},
    );
    assert.equal(incorrect.score, 0);
  } finally {
    globalThis.fetch = original;
  }
});

test("recordings are owner-scoped, saved without AI, transcription is cached, and submitted recordings are immutable", async () => {
  const fake = fakeDatabase(),
    store = createExamStore(fake.db, "alice"),
    other = createExamStore(fake.db, "bob");
  await store.initialize();
  const question = {
    ...skillsBank("A1").find((q) => q.type === "speaking"),
    id: 0,
  };
  const exam = {
    attemptId: crypto.randomUUID(),
    level: "A1",
    sessionMode: "practice",
    mode: "sample",
    startedAt: Date.now(),
    expires: Date.now() + 60000,
    questions: [question],
  };
  const env = {
    EXAM_STORE: store,
    EXAM_SECRET: "secret",
    OPENAI_API_KEY: "mock-key",
  };
  const token = await seal(exam, env),
    audio = Buffer.alloc(100, 1).toString("base64");
  const body = { token, questionId: 0, audio, mime: "audio/webm" };
  assert.equal((await call("/api/speech/recording", body, env)).status, 200);
  assert.equal(await other.getRecording(exam.attemptId, 0), null);
  let calls = 0;
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    calls++;
    assert.equal(url, "https://api.openai.com/v1/audio/transcriptions");
    assert.equal(options.body.get("model"), "gpt-transcribe");
    return Response.json({ text: "Меня зовут Анна." });
  };
  try {
    assert.equal(
      (await (await call("/api/speech/transcribe", body, env)).json()).text,
      "Меня зовут Анна.",
    );
    assert.equal(
      (await (await call("/api/speech/transcribe", body, env)).json()).cached,
      true,
    );
    assert.equal(calls, 1);
    await store.saveAttempt(exam, ["Меня зовут Анна."], {
      score: null,
      items: [],
    });
    assert.equal((await call("/api/speech/transcribe", body, env)).status, 409);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
  }
  const denied = await service.fetch(
    new Request(`http://localhost:4173/api/recordings/${exam.attemptId}/0`),
    { EXAM_STORE: other },
  );
  assert.equal(denied.status, 404);
});

test("local Russian speech engine produces a playable WAV", async () => {
  const data = await synthesizeRussian("Доброе утро!");
  assert.equal(data.subarray(0, 4).toString(), "RIFF");
  assert.equal(data.subarray(8, 12).toString(), "WAVE");
  assert.ok(data.length > 10000);
});

test("explicit AI creation follows the exercise plan, persists media and reuses the saved paper without another API request", async () => {
  const fake = fakeDatabase(),
    store = createExamStore(fake.db);
  await store.initialize();
  const env = {
    EXAM_SECRET: "secret",
    EXAM_STORE: store,
    OPENAI_API_KEY: "mock-key",
  };
  let generations = 0;
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    const payload = JSON.parse(options.body),
      input = JSON.parse(payload.input);
    generations++;
    const questions = input.requestedTypes.map((type, index) => {
      const q = { ...skillsBank("A1").find((q) => q.type === type) };
      delete q.evaluation;
      delete q.id;
      q.prompt += ` · ${input.batch}-${index}`;
      return q;
    });
    return Response.json({
      status: "completed",
      output: [
        {
          content: [
            {
              type: "output_text",
              text: JSON.stringify({ title: "AI skills", questions }),
            },
          ],
        },
      ],
    });
  };
  try {
    const response = await call(
      "/api/exam",
      { ...config, mode: "ai", fresh: true },
      env,
    );
    assert.equal(response.status, 200);
    const paper = await response.json();
    assert.equal(paper.questions.length, 30);
    assert.equal(generations, 3);
    assert.equal(fake.rows.exams[0].profile, "mixed");
    assert.ok(fake.rows.assets.length > 0);
    assert.ok(paper.questions.some((q) => q.audioId));
    assert.ok(paper.questions.some((q) => q.imageId));
    assert.equal(
      (
        await call(
          "/api/exam",
          { ...config, mode: "ai", fresh: false, examId: paper.examId },
          env,
        )
      ).status,
      200,
    );
    assert.equal(generations, 3);
    const missing = await call(
      "/api/exam",
      { ...config, profile: "listening", mode: "ai", fresh: false },
      env,
    );
    assert.equal(missing.status, 404);
    assert.equal(generations, 3);
  } finally {
    globalThis.fetch = original;
  }
});

test("Russian-only mode (lang: 'ru') switches AI generation/grading prompts, feedback labels, and grade cache keys", async () => {
  const fake = fakeDatabase(),
    store = createExamStore(fake.db);
  await store.initialize();
  const env = {
    EXAM_SECRET: "secret",
    EXAM_STORE: store,
    OPENAI_API_KEY: "mock-key",
  };
  const seenPrompts = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (_url, options) => {
    const payload = JSON.parse(options.body);
    seenPrompts.push(payload.instructions);
    if (payload.instructions.includes("Составь задания")) {
      const input = JSON.parse(payload.input);
      const questions = input.requestedTypes.map((type, index) => {
        const q = { ...skillsBank("A1").find((item) => item.type === type) };
        delete q.evaluation;
        delete q.id;
        q.prompt += ` · RU-${input.batch}-${index}`;
        return q;
      });
      return Response.json({
        status: "completed",
        output: [
          {
            content: [
              {
                type: "output_text",
                text: JSON.stringify({
                  title: "Тест ИИ на русском",
                  questions,
                }),
              },
            ],
          },
        ],
      });
    }
    const gradedInput = JSON.parse(payload.input);
    const items = gradedInput.questions.map((item) => ({
      id: item.id,
      score: 90,
      correction: "Мой исправленный ответ.",
      feedback: "Хорошая структура, уточните предлог.",
    }));
    return Response.json({
      status: "completed",
      output: [
        {
          content: [
            {
              type: "output_text",
              text: JSON.stringify({ items, summary: "Проверка завершена." }),
            },
          ],
        },
      ],
    });
  };
  try {
    const examRes = await call(
      "/api/exam",
      { ...config, mode: "ai", fresh: true, lang: "ru" },
      env,
    );
    assert.equal(examRes.status, 200);
    const exam = await examRes.json();
    assert.ok(seenPrompts.some((p) => p.includes("Составь задания")));

    const openIndex = exam.questions.findIndex((q) => q.type === "writing");
    assert.ok(openIndex >= 0);

    const checkRu = await call(
      "/api/check",
      {
        token: exam.token,
        questionId: openIndex,
        answer: "Я изучаю русский язык.",
        useAI: true,
        lang: "ru",
      },
      env,
    );
    assert.equal(checkRu.status, 200);
    const checkedRu = await checkRu.json();
    assert.equal(checkedRu.feedback, "Хорошая структура, уточните предлог.");
    assert.ok(
      seenPrompts.some((p) => p.includes("полностью на русском языке")),
    );

    const checkVi = await call(
      "/api/check",
      {
        token: exam.token,
        questionId: openIndex,
        answer: "Я изучаю русский язык.",
        useAI: true,
        lang: "vi-ru",
      },
      env,
    );
    assert.equal(checkVi.status, 200);
    assert.ok(seenPrompts.some((p) => p.includes("bằng tiếng Việt")));
    assert.equal(fake.rows.grades.length, 2);
    assert.notEqual(fake.rows.grades[0]._id, fake.rows.grades[1]._id);

    const closedIndex = exam.questions.findIndex((q) => isChoice(q));
    assert.ok(closedIndex >= 0);
    const gradeRes = await call(
      "/api/grade",
      {
        token: exam.token,
        answers: exam.questions.map((_q, i) =>
          i === openIndex ? "Я изучаю русский язык." : "",
        ),
        useAI: false,
        lang: "ru",
      },
      env,
    );
    assert.equal(gradeRes.status, 200);
    const graded = await gradeRes.json();
    assert.equal(graded.gradedBy, "ИИ + автопроверка тестов");
    assert.match(graded.summary, /Использован сохранённый результат проверки/);
    assert.equal(graded.cachedGrades, 1);
  } finally {
    globalThis.fetch = original;
  }
});
