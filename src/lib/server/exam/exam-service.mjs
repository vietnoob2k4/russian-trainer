import { createHash } from "node:crypto";
import { hasSameOrigin } from "../http/request-origin.mjs";
import { json } from "../http/respond.mjs";
import {
  LEVELS as levels,
  profiles,
  isChoice,
} from "../../shared/exercise-types.js";
import { bank as BANK } from "../banks/question-bank.mjs";
import { selectSkillsQuestions, skillsBank } from "../banks/skills-bank.mjs";
import {
  prepareQuestionMedia,
  memoryAssetStore,
  synthesizeRussian,
  transcribeRecording,
} from "../media/exercise-media.mjs";
import { generateQuestions } from "./exam-generator.mjs";
import { seal, unseal } from "./exam-tokens.mjs";
import { gradeQuestions } from "./grading.mjs";

const counts = [10, 30, 40, 50];
const timeLimits = [0, 10, 20, 30, 45, 60];
const skillKeys = [
  "language",
  "reading",
  "writing",
  "listening",
  "speaking",
  "visual",
];
const sessionModes = ["practice", "exam"];
const topics = [
  "Tổng hợp",
  "Danh từ & biến cách",
  "Đại từ & tính từ",
  "Số đếm & thời gian",
  "Giao tiếp hằng ngày",
  "Đọc hiểu",
  "Viết",
];
const MAX_BODY = 1500000;
const MAX_ANSWER = 5000;
const EXAM_TTL_MS = 4 * 60 * 60 * 1000;
const TTS_CACHE_SIZE = 200;
const TTS_CACHE_MAX_BYTES = 32 * 1024 * 1024;
const TTS_CONCURRENCY = 4;
const TTS_QUEUE_LIMIT = 24;
const ATTEMPT_ID = /^[a-zA-Z0-9-]{1,64}$/;
const RECORDING_MIMES = ["audio/webm", "audio/ogg", "audio/wav", "audio/mp4"];

const databaseRequired = (error) => json({ error, code: "DB_REQUIRED" }, 401);
const notFound = () => json({ error: "Không tìm thấy chức năng." }, 404);
const methodNotAllowed = () =>
  json({ error: "Phương thức không hỗ trợ." }, 405);
const isRecord = (value) =>
  !!value && typeof value === "object" && !Array.isArray(value);
const validAnswers = (answers, exam) =>
  Array.isArray(answers) &&
  answers.length === exam.questions.length &&
  answers.every((a) => typeof a === "string" && a.length <= MAX_ANSWER);
const validOffset = (offset) =>
  Number.isInteger(offset) && offset >= 0 && offset <= 100000;
const gradingEnv = (env, body) => ({
  ...env,
  FORCE_AI_GRADING: body.useAI === true,
  LANG: body.lang === "ru" ? "ru" : "vi-ru",
});

const ttsCache = new Map();
let ttsCacheBytes = 0;
const ttsInFlight = new Map();
const ttsQueue = [];
let ttsActive = 0;

function cacheTts(text, wav) {
  const existing = ttsCache.get(text);
  if (existing) {
    ttsCacheBytes -= existing.length;
    ttsCache.delete(text);
  }
  if (wav.length > TTS_CACHE_MAX_BYTES) return;
  while (
    ttsCache.size >= TTS_CACHE_SIZE ||
    ttsCacheBytes + wav.length > TTS_CACHE_MAX_BYTES
  ) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldest = ttsCache.get(oldestKey);
    ttsCacheBytes -= oldest?.length || 0;
    ttsCache.delete(oldestKey);
  }
  ttsCache.set(text, wav);
  ttsCacheBytes += wav.length;
}

function drainTtsQueue() {
  while (ttsActive < TTS_CONCURRENCY && ttsQueue.length > 0) {
    const job = ttsQueue.shift();
    ttsActive++;
    synthesizeRussian(job.text)
      .then((wav) => {
        cacheTts(job.text, wav);
        job.resolve(wav);
      }, job.reject)
      .finally(() => {
        ttsActive--;
        ttsInFlight.delete(job.text);
        drainTtsQueue();
      });
  }
}

/**
 * Synthesises `text` once: repeated and concurrent requests share the result,
 * and extra requests wait in a bounded queue so bursts don't fail with 503.
 */
function speak(text) {
  const cached = ttsCache.get(text);
  if (cached) {
    ttsCache.delete(text);
    ttsCache.set(text, cached);
    return cached;
  }
  const running = ttsInFlight.get(text);
  if (running) return running;
  if (ttsQueue.length >= TTS_QUEUE_LIMIT)
    throw Object.assign(
      new Error("Máy chủ đang tạo nhiều bản nghe. Hãy thử lại sau giây lát."),
      { status: 503 },
    );
  const task = new Promise((resolve, reject) => {
    ttsQueue.push({ text, resolve, reject });
    drainTtsQueue();
  });
  ttsInFlight.set(text, task);
  return task;
}

function shuffle(input) {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/** Random question order and option order, renumbered from zero. */
function shuffleQuestions(questions, count = questions.length) {
  return shuffle(questions)
    .slice(0, count)
    .map((q, id) => ({
      ...q,
      id,
      options: isChoice(q) ? shuffle(q.options) : q.options,
    }));
}
/** Picks `count` distinct rows of the built-in bank, as indexes into it. */
function sampleIds(level, count) {
  return shuffle(BANK[level].map((_, index) => index)).slice(0, count);
}
function sampleQuestions(level, ids) {
  return ids.map((bankId, id) => {
    const q = BANK[level][bankId];
    return {
      id,
      prompt: q[0],
      context: "",
      type: "choice",
      options: shuffle(q[1]),
      answer: q[2],
      alternatives: [],
      hint: q[3],
      explanation: q[4],
    };
  });
}
/** The learner-facing paper: no answer keys, listening scripts or image scenes. */
function publicExam(exam, hints) {
  return {
    title: exam.title,
    level: exam.level,
    mode: exam.mode,
    source: exam.source,
    examId: exam.examId,
    createdAt: exam.createdAt,
    profile: exam.profile,
    sessionMode: exam.sessionMode || "practice",
    attemptId: exam.attemptId,
    startedAt: exam.startedAt,
    ...(exam.timeLimitMinutes > 0
      ? {
          timeLimitMinutes: exam.timeLimitMinutes,
          deadlineAt: exam.deadlineAt,
        }
      : {}),
    hints: !!exam.hints,
    questions: exam.questions.map(
      ({
        answer: _answer,
        alternatives: _alternatives,
        explanation: _explanation,
        audioText: _audioText,
        imageScene: _imageScene,
        hint,
        ...q
      }) => ({
        ...q,
        ...(q.tokens ? { tokens: shuffle(q.tokens) } : {}),
        hint: hints ? hint : null,
      }),
    ),
  };
}
const invalidExam = (message) =>
  Object.assign(new Error(message), { status: 400 });
export async function readExamToken(token, env) {
  // Plain bank-index tokens exist only for the keyless standalone service. With
  // a session key every paper is sealed, so a hand-written token cannot be used
  // to read answers or to switch an exam-mode paper to practice.
  if (typeof token === "object" && token && !env.EXAM_SECRET) {
    const { level, ids, sessionMode = "practice" } = token;
    if (
      !levels.includes(level) ||
      !Array.isArray(ids) ||
      !counts.includes(ids.length) ||
      new Set(ids).size !== ids.length ||
      ids.some((id) => !Number.isInteger(id) || !BANK[level][id]) ||
      !sessionModes.includes(sessionMode)
    )
      throw invalidExam("Bài không hợp lệ.");
    return {
      level,
      mode: "sample",
      sessionMode,
      questions: ids.map((id, index) => {
        const q = BANK[level][id];
        return {
          id: index,
          prompt: q[0],
          type: "choice",
          answer: q[2],
          alternatives: [],
          explanation: q[4],
        };
      }),
    };
  }
  if (typeof token === "string" && env.EXAM_SECRET) return unseal(token, env);
  throw invalidExam("Không tìm thấy bài tập. Hãy tạo bài mới.");
}

async function serveAsset(url, env) {
  const id = url.pathname.split("/").pop();
  if (!/^(audio|image)-[a-f0-9]{64}$/.test(id))
    return json({ error: "Tài nguyên không hợp lệ." }, 400);
  const asset =
    (await env.EXAM_STORE?.getAsset(id)) ||
    (await memoryAssetStore.getAsset(id));
  if (!asset) return json({ error: "Không tìm thấy tài nguyên." }, 404);
  const bytes = Buffer.from(asset.data, "base64");
  return new Response(bytes, {
    headers: {
      "Content-Type": asset.mime,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}

async function serveRecording(url, env) {
  if (!env.EXAM_STORE) return databaseRequired("Hãy kết nối DB để mở bản ghi.");
  const [, , , attemptId = "", rawQuestionId] = url.pathname.split("/");
  const questionId = Number(rawQuestionId);
  if (
    !ATTEMPT_ID.test(attemptId) ||
    !/^\d{1,2}$/.test(rawQuestionId || "") ||
    questionId > 49
  )
    return json({ error: "Mã bản ghi không hợp lệ." }, 400);
  const recording = await env.EXAM_STORE.getRecording(attemptId, questionId);
  if (!recording) return json({ error: "Không tìm thấy bản ghi." }, 404);
  const bytes = Buffer.from(recording.audio, "base64");
  return new Response(bytes, {
    headers: {
      "Content-Type": recording.mime,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function serveTts(request, url, env) {
  if (request.method !== "GET") return methodNotAllowed();
  if (!hasSameOrigin(request, env))
    return json({ error: "Nguồn yêu cầu không hợp lệ." }, 403);
  const text = (url.searchParams.get("text") || "")
    .replace(/\u0301/g, "")
    .trim();
  if (!text || text.length > 300)
    return json({ error: "Nội dung phát âm không hợp lệ." }, 400);
  let wav = ttsCache.get(text);
  if (wav) {
    ttsCache.delete(text);
    ttsCache.set(text, wav);
  } else {
    const assetId =
      "audio-" +
      createHash("sha256")
        .update("tts-ru-v2:" + text)
        .digest("hex");
    const stored = await env.EXAM_STORE?.getAsset?.(assetId).catch(() => null);
    if (stored?.data) {
      wav = Buffer.from(stored.data, "base64");
      cacheTts(text, wav);
    } else {
      wav = await speak(text);
      void env.EXAM_STORE?.saveAsset?.({
        _id: assetId,
        mime: "audio/wav",
        provider: "espeak-tts-ru",
        data: wav.toString("base64"),
      }).catch(() => {});
    }
  }
  return new Response(wav, {
    headers: {
      "Content-Type": "audio/wav",
      "Content-Length": String(wav.length),
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function readDraft(env) {
  if (!env.EXAM_STORE)
    return databaseRequired("Hãy kết nối MongoDB để khôi phục bài nháp.");
  const draft = await env.EXAM_STORE.getDraft();
  if (!draft) return json({ draft: null });
  // A draft is only worth resuming while its paper can still be graded.
  try {
    await readExamToken(draft.token, env);
  } catch {
    await env.EXAM_STORE.deleteDraft(draft.attemptId).catch(() => {});
    return json({ draft: null });
  }
  return json({
    draft: {
      attemptId: draft.attemptId,
      exam: draft.exam,
      token: draft.token,
      answers: draft.answers,
      checks: draft.checks || [],
      revealed: draft.revealed || {},
      updatedAt: draft.updatedAt,
    },
  });
}

async function readPreferences(env) {
  if (!env.EXAM_STORE)
    return databaseRequired("Hãy kết nối MongoDB để tải cài đặt.");
  return json({ preferences: await env.EXAM_STORE.getPreferences() });
}

async function readStats(env) {
  if (!env.EXAM_STORE)
    return databaseRequired("Hãy kết nối MongoDB để xem thống kê.");
  return json(await env.EXAM_STORE.getStats());
}

async function writeDraft(body, env) {
  if (!env.EXAM_STORE)
    return databaseRequired("Hãy kết nối MongoDB để lưu nháp.");
  if (body.action === "delete") {
    if (typeof body.attemptId !== "string" || !ATTEMPT_ID.test(body.attemptId))
      return json({ error: "Mã lượt làm bài không hợp lệ." }, 400);
    return json(await env.EXAM_STORE.deleteDraft(body.attemptId));
  }
  // Slim update: once the draft exists server-side, clients only send answers/checks.
  if (body.token === undefined && body.exam === undefined) {
    if (typeof body.attemptId !== "string" || !ATTEMPT_ID.test(body.attemptId))
      return json({ error: "Thiếu mã lượt làm bài." }, 400);
    const existing = await env.EXAM_STORE.getDraft(body.attemptId);
    if (!existing)
      return json(
        { error: "Bản nháp chưa tồn tại.", code: "DRAFT_MISSING" },
        404,
      );
    const storedCount = existing.exam?.questions?.length || 0;
    if (
      !Array.isArray(body.answers) ||
      body.answers.length !== storedCount ||
      !body.answers.every(
        (a) => typeof a === "string" && a.length <= MAX_ANSWER,
      )
    )
      return json({ error: "Dữ liệu bài nháp không hợp lệ." }, 400);
    const checks = Array.isArray(body.checks)
      ? body.checks.slice(0, storedCount).map((c) => (isRecord(c) ? c : null))
      : [];
    const saved = await env.EXAM_STORE.updateDraft({
      attemptId: body.attemptId,
      answers: body.answers,
      checks,
      revealed: isRecord(body.revealed) ? body.revealed : {},
    });
    if (!saved)
      return json(
        { error: "Bản nháp chưa tồn tại.", code: "DRAFT_MISSING" },
        404,
      );
    return json(saved);
  }
  const exam = await readExamToken(body.token, env);
  if (!validAnswers(body.answers, exam))
    return json({ error: "Dữ liệu bài nháp không hợp lệ." }, 400);
  const attemptId =
    exam.attemptId ||
    (typeof body.attemptId === "string" && ATTEMPT_ID.test(body.attemptId)
      ? body.attemptId
      : null);
  if (!attemptId) return json({ error: "Thiếu mã lượt làm bài." }, 400);
  const checks = Array.isArray(body.checks)
    ? body.checks
        .slice(0, exam.questions.length)
        .map((c) => (isRecord(c) ? c : null))
    : [];
  const draftExam =
    isRecord(body.exam) && Array.isArray(body.exam.questions)
      ? { ...body.exam, attemptId }
      : publicExam(
          {
            ...exam,
            attemptId,
            startedAt: Number.isFinite(body.startedAt)
              ? body.startedAt
              : exam.startedAt || Date.now(),
            title:
              typeof body.title === "string" && body.title.trim()
                ? body.title.trim().slice(0, 160)
                : exam.title || `${exam.level}`,
          },
          !!exam.hints,
        );
  return json(
    await env.EXAM_STORE.saveDraft({
      attemptId,
      exam: draftExam,
      token: body.token,
      answers: body.answers,
      checks,
      revealed: isRecord(body.revealed) ? body.revealed : {},
    }),
  );
}

// Checked in this order; the first invalid field decides the error message.
const preferenceRules = [
  ["level", (v) => levels.includes(v), "Trình độ không hợp lệ."],
  ["profile", (v) => Object.hasOwn(profiles, v), "Kỹ năng không hợp lệ."],
  ["topic", (v) => topics.includes(v), "Chủ đề không hợp lệ."],
  ["count", (v) => counts.includes(v), "Số câu hỏi không hợp lệ."],
  ["hints", (v) => typeof v === "boolean", "Tùy chọn gợi ý không hợp lệ."],
  [
    "sessionMode",
    (v) => sessionModes.includes(v),
    "Chế độ làm bài không hợp lệ.",
  ],
  [
    "timeLimitMinutes",
    (v) => timeLimits.includes(v),
    "Giới hạn thời gian không hợp lệ.",
  ],
  ["mode", (v) => ["sample", "ai"].includes(v), "Nguồn đề không hợp lệ."],
  ["lang", (v) => ["vi-ru", "ru"].includes(v), "Ngôn ngữ không hợp lệ."],
  [
    "theme",
    (v) =>
      [
        "default",
        "red-gold",
        "christmas",
        "tet",
        "halloween",
        "new-year",
        "mid-autumn",
      ].includes(v),
    "Giao diện không hợp lệ.",
  ],
];

async function writePreferences(body, env) {
  if (!env.EXAM_STORE)
    return databaseRequired("Hãy kết nối MongoDB để lưu cài đặt.");
  const { updatedAt: _updatedAt, ...next } =
    (await env.EXAM_STORE.getPreferences()) || {};
  for (const [field, valid, error] of preferenceRules) {
    if (body[field] === undefined) continue;
    if (!valid(body[field])) return json({ error }, 400);
    next[field] = body[field];
  }
  return json({ preferences: await env.EXAM_STORE.savePreferences(next) });
}

async function saveSpeech(body, env, url) {
  if (!env.EXAM_STORE)
    return databaseRequired("Hãy kết nối DB để lưu bài nói.");
  const exam = await readExamToken(body.token, env);
  if (
    !Number.isInteger(body.questionId) ||
    exam.questions[body.questionId]?.type !== "speaking"
  )
    return json({ error: "Đây không phải câu luyện nói." }, 400);
  if (
    typeof body.audio !== "string" ||
    body.audio.length > 1200000 ||
    !/^[a-zA-Z0-9+/]+={0,2}$/.test(body.audio) ||
    !RECORDING_MIMES.includes(body.mime)
  )
    return json(
      { error: "Bản ghi không hợp lệ hoặc quá lớn (tối đa 900 KB)." },
      400,
    );
  const bytes = Buffer.from(body.audio, "base64");
  if (bytes.length < 64 || bytes.length > 900000)
    return json({ error: "Bản ghi quá ngắn hoặc quá lớn." }, 400);
  if (await env.EXAM_STORE.getAttempt(exam.attemptId))
    return json(
      { error: "Bài đã nộp, không thể thay bản ghi hoặc chép lời lại." },
      409,
    );
  const save = (transcript) =>
    env.EXAM_STORE.saveRecording(
      exam.attemptId,
      body.questionId,
      body.audio,
      body.mime,
      transcript,
    );
  const existing = env.EXAM_STORE.getRecordingMeta
    ? await env.EXAM_STORE.getRecordingMeta(exam.attemptId, body.questionId)
    : await env.EXAM_STORE.getRecording(exam.attemptId, body.questionId);
  const same =
    existing?.contentHash ===
    createHash("sha256")
      .update(JSON.stringify({ audio: body.audio, mime: body.mime }))
      .digest("hex");
  if (!same) await save();
  if (url.pathname.endsWith("/recording")) return json({ saved: true });
  if (same && existing.transcript)
    return json({ saved: true, text: existing.transcript, cached: true });
  const text = await transcribeRecording(env, body.audio, body.mime);
  await save(text);
  return json({ saved: true, text, cached: false });
}

/** What a list is searched for, or null when the request is not valid. */
function listFilter(body, key, allowed) {
  const { search = "", level = "" } = body;
  const choice = body[key] ?? "";
  const valid =
    typeof search === "string" &&
    search.length <= 120 &&
    (level === "" || levels.includes(level)) &&
    (choice === "" || allowed.includes(choice));
  return valid ? { search, level, [key]: choice } : null;
}

async function listHistory(body, env) {
  if (!env.EXAM_STORE)
    return databaseRequired("Hãy kết nối MongoDB để xem lịch sử.");
  const offset = body.offset ?? 0;
  if (!validOffset(offset))
    return json({ error: "Trang lịch sử không hợp lệ." }, 400);
  const filter = listFilter(body, "sessionMode", sessionModes);
  if (!filter) return json({ error: "Bộ lọc không hợp lệ." }, 400);
  return json(await env.EXAM_STORE.listAttempts(offset, filter));
}

async function readHistoryDetail(body, env) {
  if (!env.EXAM_STORE)
    return databaseRequired("Hãy kết nối MongoDB để xem lịch sử.");
  if (typeof body.id !== "string" || !body.id || body.id.length > 64)
    return json({ error: "Mã lượt làm bài không hợp lệ." }, 400);
  const record = await env.EXAM_STORE.getAttempt(body.id);
  if (!record) return json({ error: "Không tìm thấy lịch sử làm bài." }, 404);
  return json({
    id: body.id,
    exam: record.exam,
    answers: record.answers,
    result: record.result,
    seconds: record.seconds,
    recordings: await env.EXAM_STORE.listRecordings(body.id),
    date: record.completedAt,
  });
}

async function seedSkillExams(_body, env) {
  if (!env.EXAM_STORE) return databaseRequired("Hãy kết nối MongoDB trước.");
  const entries = [];
  for (const level of levels) {
    const questions = await prepareQuestionMedia(
      skillsBank(level),
      env.EXAM_STORE,
    );
    entries.push({
      seedId: "skills-v1-" + level,
      profile: "mixed",
      level,
      topic: "Tổng hợp",
      count: 50,
      title: "Bốn kỹ năng · " + level,
      types: [...new Set(questions.map((q) => q.type))],
      questions,
    });
  }
  return json(await env.EXAM_STORE.seedExams(entries));
}

async function seedSampleExams(_body, env) {
  if (!env.EXAM_STORE) return databaseRequired("Hãy kết nối MongoDB trước.");
  return json(
    await env.EXAM_STORE.seedExams(
      levels.map((level) => ({
        level,
        topic: "Tổng hợp",
        count: 50,
        title: "Đề mẫu · " + level,
        questions: sampleQuestions(level, sampleIds(level, 50)),
      })),
    ),
  );
}

async function listExams(body, env) {
  if (!env.EXAM_STORE) return databaseRequired("Hãy kết nối MongoDB trước.");
  const offset = body.offset ?? 0;
  if (!validOffset(offset))
    return json({ error: "Trang danh sách không hợp lệ." }, 400);
  const filter = listFilter(body, "profile", Object.keys(profiles));
  if (!filter) return json({ error: "Bộ lọc không hợp lệ." }, 400);
  return json(await env.EXAM_STORE.listExams(offset, filter));
}

async function listMistakes(body, env) {
  if (!env.EXAM_STORE)
    return databaseRequired("Hãy kết nối MongoDB để xem ngân hàng câu sai.");
  const offset = body.offset ?? 0;
  if (!validOffset(offset))
    return json({ error: "Trang câu sai không hợp lệ." }, 400);
  const filter = listFilter(body, "skill", skillKeys);
  if (!filter) return json({ error: "Bộ lọc không hợp lệ." }, 400);
  return json(await env.EXAM_STORE.listMistakes(offset, filter));
}

async function createExam(body, env) {
  const {
    level,
    topic,
    count,
    hints,
    mode,
    fresh = false,
    examId,
    sessionMode = "practice",
    timeLimitMinutes = 0,
    random = false,
    profile,
    skill = "",
    lang = "vi-ru",
  } = body;
  if (mode === "mistakes") {
    if (!env.EXAM_STORE)
      return databaseRequired(
        "Hãy kết nối MongoDB để ôn lại các câu từng sai.",
      );
    if (
      (level !== undefined && level !== "" && !levels.includes(level)) ||
      (skill !== "" && !skillKeys.includes(skill)) ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > 50 ||
      typeof hints !== "boolean" ||
      !sessionModes.includes(sessionMode) ||
      !timeLimits.includes(timeLimitMinutes)
    )
      return json({ error: "Lựa chọn bài ôn câu sai không hợp lệ." }, 400);
    if (!env.EXAM_SECRET)
      throw new Error("Backend cần khóa phiên để giữ kín đáp án bài ôn.");
    const picked = await env.EXAM_STORE.getMistakeQuestions({
      level: level || "",
      skill,
      count,
    });
    const showHints = hints && sessionMode === "practice";
    const startedAt = Date.now();
    const limit = sessionMode === "exam" ? timeLimitMinutes : 0;
    const exam = {
      level: picked.level,
      profile: "mixed",
      mode: "sample",
      source: "mistakes",
      sessionMode,
      hints: showHints,
      attemptId: crypto.randomUUID(),
      startedAt,
      ...(limit > 0
        ? { timeLimitMinutes: limit, deadlineAt: startedAt + limit * 60000 }
        : {}),
      title: `Ôn câu từng sai${level ? ` · ${level}` : ""}`,
      expires: startedAt + EXAM_TTL_MS,
      questions: shuffleQuestions(picked.questions),
    };
    return json({
      ...publicExam(exam, showHints),
      token: await seal(exam, env),
    });
  }
  if (
    (profile !== undefined && !Object.hasOwn(profiles, profile)) ||
    !levels.includes(level) ||
    !topics.includes(topic) ||
    !counts.includes(count) ||
    typeof hints !== "boolean" ||
    !["sample", "ai"].includes(mode) ||
    typeof fresh !== "boolean" ||
    !sessionModes.includes(sessionMode) ||
    !timeLimits.includes(timeLimitMinutes) ||
    typeof random !== "boolean" ||
    (random && (fresh || examId !== undefined || mode !== "ai"))
  )
    return json({ error: "Lựa chọn bài tập không hợp lệ." }, 400);
  if (
    examId !== undefined &&
    (typeof examId !== "string" ||
      !examId ||
      examId.length > 64 ||
      fresh ||
      mode !== "ai")
  )
    return json({ error: "Mã đề không hợp lệ." }, 400);
  if (mode === "sample" && topic !== "Tổng hợp")
    return json(
      {
        error: "Bài mẫu hỗ trợ chủ đề Tổng hợp. Chọn AI để luyện chủ đề riêng.",
      },
      400,
    );
  const showHints = hints && sessionMode === "practice";
  const startedAt = Date.now();
  const limit = sessionMode === "exam" ? timeLimitMinutes : 0;
  const exam = {
    level,
    profile,
    mode,
    sessionMode,
    hints: showHints,
    attemptId: crypto.randomUUID(),
    startedAt,
    ...(limit > 0
      ? { timeLimitMinutes: limit, deadlineAt: startedAt + limit * 60000 }
      : {}),
    title: topic + " · " + level,
    expires: startedAt + EXAM_TTL_MS,
  };
  const respond = async (token) =>
    json({
      ...publicExam(exam, showHints),
      token: token ?? (await seal(exam, env)),
    });

  if (mode === "sample" && profile && profile !== "choice") {
    if (!env.EXAM_SECRET)
      throw new Error(
        "Backend cần khóa phiên để giữ kín đáp án bài đa kỹ năng.",
      );
    exam.title = profiles[profile].label + " · " + level;
    const selected = await prepareQuestionMedia(
      selectSkillsQuestions(level, profile, count),
      env.EXAM_STORE || memoryAssetStore,
    );
    exam.questions = shuffleQuestions(selected);
    return respond();
  }
  if (mode === "sample") {
    const ids = sampleIds(level, count);
    exam.questions = sampleQuestions(level, ids);
    // Without a session key the answers are looked up by bank ID on grading,
    // so no answer key is ever sent to the learner.
    return respond(env.EXAM_SECRET ? undefined : { level, ids, sessionMode });
  }

  if (!env.EXAM_STORE && !env.OPENAI_API_KEY)
    return json(
      { error: "AI chưa được kết nối. Bạn có thể làm bài mẫu ngay." },
      503,
    );
  if (!fresh && !env.EXAM_STORE)
    return json(
      {
        error: "Backend MongoDB chưa được kết nối. Không tự gọi AI để tạo đề.",
      },
      503,
    );
  if (random && !env.EXAM_STORE)
    return json({ error: "Hãy kết nối MongoDB để ghép đề ngẫu nhiên." }, 503);
  const generate = async (needed = count, previous = []) =>
    prepareQuestionMedia(
      await generateQuestions(
        env,
        { level, topic, count, profile, lang },
        needed,
        previous,
      ),
      env.EXAM_STORE || memoryAssetStore,
    );
  const stored = random
    ? await env.EXAM_STORE.getRandomExam({ level, topic, count, profile })
    : env.EXAM_STORE
      ? await env.EXAM_STORE.getExam(
          { level, topic, count, fresh, examId, profile },
          generate,
        )
      : { questions: await generate(), source: "ai" };
  if (profile) exam.title = profiles[profile].label + " · " + level;
  if (random) exam.title = "Đề ngẫu nhiên · " + level;
  if (examId) {
    exam.level = stored.level;
    exam.title = stored.title || stored.topic + " · " + stored.level;
  }
  if (stored.origin === "sample") exam.mode = "sample";
  exam.profile = stored.profile || profile;
  exam.examId = stored.id;
  exam.createdAt = stored.createdAt;
  exam.questions = shuffleQuestions(
    stored.questions,
    examId ? stored.count : count,
  );
  exam.source = stored.source;
  return respond();
}

async function checkAnswer(body, env) {
  const exam = await readExamToken(body.token, env);
  if (exam.sessionMode === "exam")
    return json(
      {
        error:
          "Chế độ thi chỉ hiện kết quả sau khi hoàn thành và nộp toàn bộ bài.",
      },
      403,
    );
  const { questionId, answer } = body;
  if (
    !Number.isInteger(questionId) ||
    !exam.questions[questionId] ||
    typeof answer !== "string" ||
    !answer.trim() ||
    answer.length > MAX_ANSWER
  )
    return json({ error: "Câu trả lời không hợp lệ." }, 400);
  const question = { ...exam.questions[questionId], id: 0 };
  const result = await gradeQuestions(
    { ...exam, questions: [question] },
    [answer],
    gradingEnv(env, body),
  );
  return json({ ...result.items[0], id: questionId });
}

async function gradeExam(body, env) {
  const exam = await readExamToken(body.token, env);
  if (!validAnswers(body.answers, exam))
    return json({ error: "Câu trả lời không hợp lệ hoặc quá dài." }, 400);
  const timedOut =
    Number.isFinite(exam.deadlineAt) && Date.now() >= exam.deadlineAt;
  if (
    exam.sessionMode === "exam" &&
    !timedOut &&
    body.answers.some((answer) => !answer.trim())
  )
    return json(
      {
        error: "Hãy trả lời tất cả các câu trước khi nộp bài thi.",
        code: "INCOMPLETE_EXAM",
      },
      400,
    );
  const store = exam.attemptId ? env.EXAM_STORE : null;
  const submitted = (saved) =>
    json({ ...saved.result, attemptId: exam.attemptId, historySaved: true });
  if (store) {
    const saved = await store.getAttempt(exam.attemptId);
    if (saved) {
      if (!store.sameSubmission(saved, body.answers))
        return json(
          { error: "Bài này đã được nộp. Hãy bắt đầu lượt mới để làm lại." },
          409,
        );
      return submitted(saved);
    }
  }
  const result = await gradeQuestions(
    exam,
    body.answers,
    gradingEnv(env, body),
  );
  if (!store) return json({ ...result, historySaved: false });
  const saved = await store.saveAttempt(
    publicExam(exam, !!exam.hints),
    body.answers,
    result,
  );
  await store.deleteDraft(exam.attemptId).catch(() => {});
  return submitted(saved);
}

const getRoutes = {
  "/api/exam/draft": readDraft,
  "/api/preferences": readPreferences,
  "/api/stats": readStats,
};
const postRoutes = {
  "/api/exam/draft": writeDraft,
  "/api/preferences": writePreferences,
  "/api/speech/recording": saveSpeech,
  "/api/speech/transcribe": saveSpeech,
  "/api/history": listHistory,
  "/api/history/detail": readHistoryDetail,
  "/api/mistakes": listMistakes,
  "/api/exams/seed-skills": seedSkillExams,
  "/api/exams/seed": seedSampleExams,
  "/api/exams": listExams,
  "/api/exam": createExam,
  "/api/check": checkAnswer,
  "/api/grade": gradeExam,
};

async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path.startsWith("/api/assets/")) return serveAsset(url, env);
  if (path.startsWith("/api/recordings/")) return serveRecording(url, env);
  if (path === "/api/speech/tts") return serveTts(request, url, env);
  if (path === "/api/status") return json({ ai: !!env.OPENAI_API_KEY });
  if (request.method === "GET" && Object.hasOwn(getRoutes, path))
    return getRoutes[path](env);
  if (!path.startsWith("/api/")) return notFound();
  if (request.method !== "POST") return methodNotAllowed();
  if (!hasSameOrigin(request, env))
    return json({ error: "Nguồn yêu cầu không hợp lệ." }, 403);
  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ error: "Dữ liệu quá dài." }, 413);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Dữ liệu không hợp lệ." }, 400);
  }
  if (!Object.hasOwn(postRoutes, path)) return notFound();
  // Every handler reads fields off the body, so `null`, arrays and scalars are
  // rejected here instead of surfacing as a TypeError (HTTP 500) further down.
  if (!isRecord(body)) return json({ error: "Dữ liệu không hợp lệ." }, 400);
  return postRoutes[path](body, env, url);
}

export default {
  async fetch(request, env = {}) {
    try {
      return await route(request, env);
    } catch (error) {
      const safe = !!(error?.status || error?.expose);
      if (!safe) {
        console.error("[russo] Exam service unexpected error:", error);
      }
      return json(
        {
          error: safe
            ? error.message || "Có lỗi xảy ra. Hãy thử lại."
            : "Có lỗi xảy ra trên máy chủ. Hãy thử lại.",
          ...(error?.code ? { code: error.code } : {}),
        },
        error?.status || 500,
      );
    }
  },
};
