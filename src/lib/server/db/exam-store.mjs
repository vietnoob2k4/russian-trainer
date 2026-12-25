import { createHash, randomUUID } from "node:crypto";
import { exerciseTypes, profiles } from "../../shared/exercise-types.js";
import { escapeRegex, fold, foundIn } from "../../shared/text-match.js";
import { questionContentOf, questionRevisionId } from "./question-hash.mjs";

export { questionContentOf, questionRevisionId };

export const DATABASE = process.env.MONGODB_DB || "russian_trainer";
const VERSION = 1;
const DAY_MS = 24 * 60 * 60 * 1000;
const VN_DAY_FMT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
});
const SKILL_KEYS = [
  "language",
  "reading",
  "writing",
  "listening",
  "speaking",
  "visual",
];
const dayNumberOf = (dayStr) =>
  Math.floor(Date.parse(`${dayStr}T00:00:00Z`) / DAY_MS);

export function computeStreak(days, nowMs = Date.now()) {
  const unique = [...new Set((days || []).filter(Boolean))].sort();
  if (!unique.length) return { streak: 0, longestStreak: 0 };
  const nums = unique.map(dayNumberOf).filter(Number.isFinite);
  if (!nums.length) return { streak: 0, longestStreak: 0 };
  let longestStreak = 1;
  let run = 1;
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === nums[i - 1] + 1) {
      run++;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 1;
    }
  }
  const todayNum = dayNumberOf(VN_DAY_FMT.format(new Date(nowMs)));
  const lastNum = nums[nums.length - 1];
  let streak = 0;
  if (lastNum === todayNum || lastNum === todayNum - 1) {
    streak = 1;
    for (let i = nums.length - 2; i >= 0; i--) {
      if (nums[i] === nums[i + 1] - 1) streak++;
      else break;
    }
  }
  return { streak, longestStreak };
}

function mistakeKeyOf(q) {
  return digest([
    q.type || "choice",
    (q.prompt || "").normalize("NFC").trim(),
    (q.context || "").normalize("NFC").trim(),
    q.audioId || "",
    q.imageId || "",
  ]);
}

function collectMistakesAndSkills(records) {
  const skillTotals = new Map(
    SKILL_KEYS.map((skill) => [
      skill,
      { skill, scoreSum: 0, graded: 0, total: 0 },
    ]),
  );
  const latestByKey = new Map();
  const wrongCounts = new Map();

  // Records are expected newest-first.
  for (const record of records) {
    const questions = Array.isArray(record.exam?.questions)
      ? record.exam.questions
      : [];
    const items = Array.isArray(record.result?.items)
      ? record.result.items
      : [];
    const answers = Array.isArray(record.answers) ? record.answers : [];
    const itemById = new Map(items.map((it) => [it.id, it]));

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q) continue;
      const item = itemById.get(q.id ?? i) || items[i];
      const skill = exerciseTypes[q.type]?.skill || "language";
      const bucket = skillTotals.get(skill);
      if (bucket) {
        bucket.total++;
        if (item && Number.isFinite(item.score)) {
          bucket.graded++;
          bucket.scoreSum += item.score;
        }
      }

      if (!item || !Number.isFinite(item.score)) continue;
      const key = mistakeKeyOf(q);
      if (item.score < 100) {
        wrongCounts.set(key, (wrongCounts.get(key) || 0) + 1);
      }
      if (!latestByKey.has(key)) {
        latestByKey.set(key, {
          key,
          score: item.score,
          attemptId: String(record._id),
          questionIndex: i,
          examTitle: record.exam?.title || record.exam?.level || "",
          level: record.exam?.level || "A1",
          completedAt: record.completedAt || null,
          studentAnswer: typeof answers[i] === "string" ? answers[i] : "",
          correction:
            typeof item.correction === "string" ? item.correction : "",
          feedback: typeof item.feedback === "string" ? item.feedback : "",
          skill,
          question: q,
        });
      }
    }
  }

  const activeMistakes = [];
  for (const entry of latestByKey.values()) {
    if (entry.score < 100 && entry.correction.trim()) {
      activeMistakes.push({
        id: entry.key,
        attemptId: entry.attemptId,
        questionIndex: entry.questionIndex,
        examTitle: entry.examTitle,
        level: entry.level,
        skill: entry.skill,
        type: entry.question.type || "choice",
        prompt: entry.question.prompt || "",
        context: entry.question.context || "",
        options: Array.isArray(entry.question.options)
          ? entry.question.options
          : [],
        tokens: Array.isArray(entry.question.tokens)
          ? entry.question.tokens
          : undefined,
        imageId: entry.question.imageId || undefined,
        audioId: entry.question.audioId || undefined,
        hint: entry.question.hint || null,
        rubric: entry.question.rubric || "",
        studentAnswer: entry.studentAnswer,
        correction: entry.correction,
        feedback: entry.feedback,
        lastScore: entry.score,
        wrongCount: wrongCounts.get(entry.key) || 1,
        completedAt: entry.completedAt,
      });
    }
  }

  const skillStats = [...skillTotals.values()].map((bucket) => ({
    skill: bucket.skill,
    graded: bucket.graded,
    total: bucket.total,
    score: bucket.graded ? Math.round(bucket.scoreSum / bucket.graded) : null,
  }));

  return { activeMistakes, skillStats };
}
const inFlight = new Map();
const unsaved = new Map();
const digest = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const gradeKey = (q, answer, level, lang = "vi-ru") =>
  digest({
    version: VERSION,
    level,
    ...(lang === "ru" ? { lang } : {}),
    prompt: q.prompt,
    context: q.context,
    type: q.type,
    answer: q.answer,
    alternatives: q.alternatives,
    explanation: q.explanation,
    ...(q.rubric ? { rubric: q.rubric } : {}),
    ...(q.audioText ? { audioText: q.audioText } : {}),
    ...(q.imageId ? { imageId: q.imageId } : {}),
    studentAnswer: answer.normalize("NFC").trim(),
  });
const failure = () =>
  new Error(
    "Không đọc hoặc lưu được dữ liệu MongoDB. Kiểm tra kết nối và quyền readWrite rồi thử lại.",
  );

const searchKeyOf = (parts) =>
  fold(parts.filter((part) => typeof part === "string" && part).join(" "));

const questionSearchText = (q) =>
  searchKeyOf([
    q.prompt,
    q.context,
    q.answer,
    q.explanation,
    q.hint,
    q.audioText,
    ...(Array.isArray(q.options) ? q.options : []),
  ]);

/**
 * Up to 21 documents from `offset`: a page of 20 and whether more follow.
 * Uses the denormalised `searchText` field directly in MongoDB when present;
 * legacy documents without `searchText` still fall back to accent-free match.
 */
async function pageOf(
  collection,
  baseQuery,
  projection,
  order,
  offset,
  search,
  textsOf,
) {
  if (!search?.trim()) {
    return collection
      .find(baseQuery, projection ? { projection } : undefined)
      .sort(order)
      .skip(offset)
      .limit(21)
      .toArray();
  }
  const term = fold(search);
  const query = {
    ...baseQuery,
    $or: [
      { searchText: { $regex: escapeRegex(term) } },
      { searchText: { $exists: false } },
    ],
  };
  const docs = await collection
    .find(query, projection ? { projection } : undefined)
    .sort(order)
    .toArray();
  return docs
    .filter((doc) =>
      typeof doc.searchText === "string"
        ? doc.searchText.includes(term)
        : foundIn(textsOf(doc), search),
    )
    .slice(offset, offset + 21);
}

export function createExamStore(
  db,
  namespace = "default",
  { migrateOnInit = true } = {},
) {
  const exams = db.collection("exams");
  const grades = db.collection("grades");
  const questions = db.collection("questions");
  const backups = db.collection("exams_legacy_backup");
  const attempts = db.collection("attempts");
  const assets = db.collection("assets");
  const recordings = db.collection("recordings");
  const examDrafts = db.collection("exam_drafts");
  const userPreferences = db.collection("user_preferences");
  const owner = digest(namespace);
  const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
  const contentOf = questionContentOf;
  const questionId = questionRevisionId;
  async function saveQuestions(items, level = null) {
    const documents = new Map(
      items.map((q) => {
        const content = contentOf(q);
        return [
          questionId(q),
          {
            content,
            type: content.type,
            searchText: questionSearchText(content),
            schemaVersion: 1,
            createdAt: new Date(),
          },
        ];
      }),
    );
    if (documents.size)
      await questions.bulkWrite(
        [...documents].map(([_id, document]) => ({
          updateOne: {
            filter: { _id },
            update: {
              $setOnInsert: document,
              ...(level ? { $addToSet: { levels: level } } : {}),
            },
            upsert: true,
          },
        })),
        { ordered: false },
      );
    const ids = items.map(questionId);
    // Confirm every immutable revision exists before publishing references or
    // removing embedded data. Failed writes can be safely retried by content ID.
    const stored = await questions
      .find({ _id: { $in: [...documents.keys()] } })
      .toArray();
    if (
      stored.length !== documents.size ||
      stored.some((doc) => "qv1-" + digest(doc.content) !== doc._id)
    )
      throw new Error(
        "Câu hỏi chưa được lưu đầy đủ hoặc dữ liệu không nhất quán.",
      );
    return ids;
  }
  async function loadQuestions(exam) {
    if (!Array.isArray(exam.questionIds))
      throw new Error("Đề chưa được chuyển sang cấu trúc câu hỏi dùng chung.");
    if (exam.questionIds.length !== exam.count)
      throw new Error("Số câu tham chiếu trong đề không hợp lệ.");
    const documents = await questions
      .find({ _id: { $in: exam.questionIds } })
      .toArray();
    const found = new Map(documents.map((doc) => [doc._id, doc]));
    return exam.questionIds.map((id, index) => {
      const document = found.get(id);
      if (!document || "qv1-" + digest(document.content) !== id)
        throw new Error(
          "Đề bị thiếu câu hỏi hoặc phiên bản câu hỏi không hợp lệ.",
        );
      return { ...document.content, id: index };
    });
  }
  async function migrateLegacyExams() {
    let migrated = 0;
    const cursor = exams.find({
      version: VERSION,
      questions: { $exists: true },
    });
    for await (const exam of cursor) {
      if (
        !Array.isArray(exam.questions) ||
        exam.questions.length !== exam.count
      )
        throw new Error(
          "Đề cũ có số câu không hợp lệ; dữ liệu gốc được giữ nguyên.",
        );
      const questionIds = await saveQuestions(exam.questions);
      await backups.updateOne(
        { _id: exam._id },
        { $setOnInsert: exam },
        { upsert: true },
      );
      await exams.updateOne(
        { _id: exam._id, questions: { $exists: true } },
        { $set: { questionIds, schemaVersion: 2 }, $unset: { questions: "" } },
      );
      migrated++;
    }
    return { migratedExams: migrated };
  }
  return {
    async hasAsset(id) {
      try {
        return !!(await assets.findOne(
          { _id: id },
          { projection: { _id: 1 } },
        ));
      } catch {
        throw failure();
      }
    },
    async getAsset(id) {
      try {
        return await assets.findOne({ _id: id });
      } catch {
        throw failure();
      }
    },
    async saveAsset(asset) {
      try {
        await assets.updateOne(
          { _id: asset._id },
          { $setOnInsert: { ...asset, createdAt: new Date() } },
          { upsert: true },
        );
      } catch {
        throw failure();
      }
    },
    async getRecordingMeta(attemptId, questionId) {
      try {
        return await recordings.findOne(
          { _id: `${owner}:${attemptId}:${questionId}`, owner },
          { projection: { contentHash: 1, transcript: 1 } },
        );
      } catch {
        throw failure();
      }
    },
    async getRecording(attemptId, questionId) {
      try {
        return await recordings.findOne({
          _id: `${owner}:${attemptId}:${questionId}`,
          owner,
        });
      } catch {
        throw failure();
      }
    },
    async saveRecording(attemptId, questionId, audio, mime, transcript = "") {
      if (await attempts.findOne({ _id: attemptId, owner }))
        throw Object.assign(new Error("Bài đã nộp, không thể thay bản ghi."), {
          status: 409,
        });
      try {
        await recordings.updateOne(
          { _id: `${owner}:${attemptId}:${questionId}`, owner },
          {
            $set: {
              owner,
              attemptId,
              questionId,
              audio,
              mime,
              contentHash: digest({ audio, mime }),
              transcript,
              updatedAt: new Date(),
            },
          },
          { upsert: true },
        );
      } catch {
        throw failure();
      }
    },
    async listRecordings(attemptId) {
      try {
        const rows = await recordings
          .find({ attemptId, owner }, { projection: { questionId: 1 } })
          .toArray();
        return rows.map((row) => row.questionId);
      } catch {
        throw failure();
      }
    },
    async initialize() {
      // Older local builds allowed only one exam per level/topic/count. Keep the
      // documents and replace only that old index to permit an expanding library.
      let indexes;
      try {
        indexes = await exams.listIndexes().toArray();
      } catch (error) {
        if (error.code !== 26) throw error;
        indexes = [];
      }
      const old = indexes.find(
        (index) =>
          index.name === "version_1_level_1_topic_1_count_1" && index.unique,
      );
      if (old) await exams.dropIndex(old.name);
      await Promise.all([
        exams.createIndex({
          version: 1,
          level: 1,
          topic: 1,
          count: 1,
          createdAt: -1,
        }),
        exams.createIndex({ version: 1, archived: 1, searchText: 1 }),
        questions.createIndex({ levels: 1, "content.type": 1 }),
        questions.createIndex({ type: 1 }),
        attempts.createIndex({ owner: 1, completedAt: -1, _id: 1 }),
        attempts.createIndex({ owner: 1, "exam.examId": 1 }),
        attempts.createIndex({ owner: 1, searchText: 1 }),
        recordings.createIndex({ owner: 1, attemptId: 1, questionId: 1 }),
        examDrafts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        examDrafts.createIndex({ owner: 1, updatedAt: -1 }),
      ]);
      return migrateOnInit ? migrateLegacyExams() : { migratedExams: 0 };
    },
    migrateLegacyExams,
    async seedExams(entries) {
      try {
        for (const entry of entries) {
          const _id = entry.seedId || `sample-v${VERSION}-${entry.level}`;
          if (await exams.findOne({ _id })) continue;
          const { questions: items, seedId: _seedId, ...metadata } = entry;
          const questionIds = await saveQuestions(items, metadata.level);
          const examTitle =
            metadata.title || metadata.topic + " · " + metadata.level;
          await exams.updateOne(
            { _id },
            {
              $setOnInsert: {
                ...metadata,
                searchText: searchKeyOf([
                  examTitle,
                  metadata.topic,
                  metadata.level,
                ]),
                version: VERSION,
                schemaVersion: 2,
                origin: "sample",
                createdAt: new Date(),
                questionIds,
              },
            },
            { upsert: true },
          );
        }
        return { seeded: entries.length };
      } catch {
        throw failure();
      }
    },
    async listExams(offset = 0, { search, level, profile } = {}) {
      try {
        const documents = await pageOf(
          exams,
          {
            version: VERSION,
            archived: { $ne: true },
            ...(level && { level }),
            // Exams saved before the skill profiles are all "choice".
            ...(profile && {
              profile:
                profile === "choice" ? { $in: [profile, null] } : profile,
            }),
          },
          { questions: 0, questionIds: 0 },
          { createdAt: -1, _id: 1 },
          offset,
          search,
          (doc) => [doc.title, doc.topic, doc.level],
        );
        return {
          exams: documents.slice(0, 20).map((doc) => ({
            id: String(doc._id),
            level: doc.level,
            topic: doc.topic,
            count: doc.count,
            createdAt: doc.createdAt,
            title: doc.title || doc.topic + " · " + doc.level,
            origin: doc.origin || "ai",
            profile: doc.profile || "choice",
            types: doc.types || ["choice"],
          })),
          hasMore: documents.length > 20,
        };
      } catch {
        throw failure();
      }
    },
    async getRandomExam({ level, topic, count, profile }) {
      try {
        const matching = await exams
          .find(
            {
              version: VERSION,
              level,
              archived: { $ne: true },
              ...(topic === "Tổng hợp" ? {} : { topic }),
            },
            { projection: { questionIds: 1, origin: 1 } },
          )
          .toArray();
        const ids = [
          ...new Set(matching.flatMap((exam) => exam.questionIds || [])),
        ];
        const matchStage = { _id: { $in: ids } };
        if (profile && profile !== "mixed") {
          matchStage["content.type"] = { $in: profiles[profile].types };
        }
        const documents = await questions
          .aggregate([{ $match: matchStage }, { $sample: { size: count } }])
          .toArray();
        if (documents.length < count) {
          const error = new Error(
            `Kho chỉ có ${documents.length} câu phù hợp, chưa đủ ${count} câu để ghép đề ngẫu nhiên. Chọn số câu thấp hơn hoặc bổ sung đề vào kho.`,
          );
          error.status = 422;
          throw error;
        }
        if (documents.some((doc) => "qv1-" + digest(doc.content) !== doc._id))
          throw new Error("Dữ liệu câu hỏi không nhất quán.");
        return {
          questions: documents.map((doc, index) => ({
            ...doc.content,
            id: index,
          })),
          source: "random",
          origin: matching.every((exam) => exam.origin === "sample")
            ? "sample"
            : "ai",
        };
      } catch (error) {
        if (error.status === 422) throw error;
        throw failure();
      }
    },
    async getAttempt(id) {
      try {
        return await attempts.findOne({ _id: id, owner });
      } catch {
        throw failure();
      }
    },
    async saveAttempt(exam, answers, result) {
      const completedAt = new Date();
      const record = {
        owner,
        exam,
        answers,
        result,
        searchText: searchKeyOf([exam.title, exam.level]),
        count: exam.questions.length,
        submissionHash: digest(answers),
        completedAt,
        seconds: Math.max(
          0,
          Math.round((completedAt.getTime() - exam.startedAt) / 1000),
        ),
      };
      try {
        await attempts.updateOne(
          { _id: exam.attemptId, owner },
          { $setOnInsert: record },
          { upsert: true },
        );
      } catch (error) {
        // Two submissions of one attempt can race on the upsert; the loser
        // falls through to compare itself with the record that won.
        if (error?.code !== 11000) throw failure();
      }
      const saved = await attempts.findOne({ _id: exam.attemptId, owner });
      if (!saved || saved.submissionHash !== record.submissionHash) {
        const error = new Error("Bài này đã được nộp với câu trả lời khác.");
        error.status = 409;
        throw error;
      }
      return saved;
    },
    sameSubmission(record, answers) {
      return record.submissionHash === digest(answers);
    },
    async listAttempts(offset = 0, { search, level, sessionMode } = {}) {
      try {
        const records = await pageOf(
          attempts,
          {
            owner,
            ...(level && { "exam.level": level }),
            ...(sessionMode && {
              "exam.sessionMode":
                sessionMode === "exam" ? "exam" : { $ne: "exam" },
            }),
          },
          {
            "exam.title": 1,
            "exam.level": 1,
            "exam.mode": 1,
            "exam.source": 1,
            "exam.sessionMode": 1,
            "exam.hints": 1,
            "result.score": 1,
            searchText: 1,
            count: 1,
            seconds: 1,
            completedAt: 1,
          },
          { completedAt: -1, _id: 1 },
          offset,
          search,
          (record) => [record.exam.title, record.exam.level],
        );
        return {
          attempts: records.slice(0, 20).map((record) => ({
            id: record._id,
            level: record.exam.level,
            title: record.exam.title,
            mode: record.exam.mode,
            source: record.exam.source,
            sessionMode: record.exam.sessionMode,
            hints: record.exam.hints,
            score: record.result.score,
            count: record.count,
            seconds: record.seconds,
            date: record.completedAt,
          })),
          hasMore: records.length > 20,
        };
      } catch {
        throw failure();
      }
    },
    async getExam(criteria, generate) {
      const { level, topic, count, fresh = false, examId, profile } = criteria;
      let existing;
      try {
        existing = await exams.findOne(
          examId
            ? { version: VERSION, _id: examId, archived: { $ne: true } }
            : {
                version: VERSION,
                archived: { $ne: true },
                level,
                topic,
                count: { $gte: count },
                ...(profile ? { profile } : {}),
              },
          { sort: { count: 1, createdAt: -1 } },
        );
      } catch {
        throw failure();
      }
      if (!fresh) {
        if (existing)
          return {
            questions: await loadQuestions(existing),
            source: "database",
            origin: existing.origin,
            profile: existing.profile,
            title: existing.title,
            id: String(existing._id),
            level: existing.level,
            topic: existing.topic,
            count: existing.count,
            createdAt: existing.createdAt,
          };
        const error = new Error(
          "Kho chưa có đề phù hợp với lựa chọn này. Nhấn “Tạo đề mới bằng AI” để tạo và lưu đề.",
        );
        error.status = 404;
        error.code = "NO_SAVED_EXAM";
        throw error;
      }
      const lockKey = digest({
        namespace,
        profile,
        version: VERSION,
        level,
        topic,
        count,
      });
      const waiting = inFlight.get(lockKey);
      if (waiting) {
        const result = await waiting;
        return { ...result, source: "database" };
      }
      const operation = (async () => {
        let pending = unsaved.get(lockKey);
        if (!pending) {
          pending = {
            id: randomUUID(),
            createdAt: new Date(),
            questions: await generate(count, []),
          };
          unsaved.set(lockKey, pending);
        }
        try {
          const questionIds = await saveQuestions(pending.questions, level);
          const examTitle =
            (profile ? profiles[profile].label : topic) + " · " + level;
          await exams.updateOne(
            { _id: pending.id },
            {
              $setOnInsert: {
                version: VERSION,
                schemaVersion: 2,
                ...(profile ? { profile } : {}),
                title: examTitle,
                searchText: searchKeyOf([examTitle, topic, level]),
                types: [...new Set(pending.questions.map((q) => q.type))],
                level,
                topic,
                count,
                questionIds,
                createdAt: pending.createdAt,
              },
            },
            { upsert: true },
          );
        } catch {
          throw failure();
        }
        unsaved.delete(lockKey);
        return {
          questions: pending.questions,
          source: "ai",
          id: pending.id,
          createdAt: pending.createdAt,
        };
      })();
      inFlight.set(lockKey, operation);
      try {
        return await operation;
      } finally {
        inFlight.delete(lockKey);
      }
    },
    async getDraft(attemptId = null) {
      try {
        const now = new Date();
        if (attemptId) {
          return await examDrafts.findOne({
            _id: `${owner}:${attemptId}`,
            owner,
            expiresAt: { $gte: now },
          });
        }
        const rows = await examDrafts
          .find({ owner, expiresAt: { $gte: now } })
          .sort({ updatedAt: -1 })
          .limit(1)
          .toArray();
        return rows[0] || null;
      } catch {
        throw failure();
      }
    },
    async saveDraft({
      attemptId,
      exam,
      token,
      answers,
      checks = [],
      revealed = {},
    }) {
      if (await attempts.findOne({ _id: attemptId, owner }))
        throw Object.assign(new Error("Bài đã nộp, không thể lưu nháp."), {
          status: 409,
        });
      try {
        const now = new Date();
        await examDrafts.updateOne(
          { _id: `${owner}:${attemptId}`, owner },
          {
            $set: {
              owner,
              attemptId,
              exam,
              token,
              answers,
              checks,
              revealed,
              updatedAt: now,
              expiresAt: new Date(now.getTime() + DRAFT_TTL_MS),
            },
          },
          { upsert: true },
        );
        return { saved: true, updatedAt: now };
      } catch {
        throw failure();
      }
    },
    async updateDraft({ attemptId, answers, checks = [], revealed = {} }) {
      if (await attempts.findOne({ _id: attemptId, owner }))
        throw Object.assign(new Error("Bài đã nộp, không thể lưu nháp."), {
          status: 409,
        });
      try {
        const now = new Date();
        const res = await examDrafts.updateOne(
          { _id: `${owner}:${attemptId}`, owner },
          {
            $set: {
              answers,
              checks,
              revealed,
              updatedAt: now,
              expiresAt: new Date(now.getTime() + DRAFT_TTL_MS),
            },
          },
        );
        if (!res.matchedCount) return null;
        return { saved: true, updatedAt: now };
      } catch {
        throw failure();
      }
    },
    async deleteDraft(attemptId) {
      try {
        await examDrafts.deleteOne({ _id: `${owner}:${attemptId}`, owner });
        return { deleted: true };
      } catch {
        throw failure();
      }
    },
    async getPreferences() {
      try {
        const doc = await userPreferences.findOne({ _id: owner });
        return doc ? { ...doc.preferences, updatedAt: doc.updatedAt } : null;
      } catch {
        throw failure();
      }
    },
    async savePreferences(preferences) {
      try {
        const updatedAt = new Date();
        await userPreferences.updateOne(
          { _id: owner },
          { $set: { owner, preferences, updatedAt } },
          { upsert: true },
        );
        return { ...preferences, updatedAt };
      } catch {
        throw failure();
      }
    },
    async getStats() {
      try {
        const [facets] = await attempts
          .aggregate([
            { $match: { owner } },
            {
              $facet: {
                overall: [
                  {
                    $group: {
                      _id: null,
                      totalCount: { $sum: 1 },
                      scoreSum: {
                        $sum: {
                          $cond: [
                            { $isNumber: "$result.score" },
                            "$result.score",
                            0,
                          ],
                        },
                      },
                      scoredCount: {
                        $sum: {
                          $cond: [{ $isNumber: "$result.score" }, 1, 0],
                        },
                      },
                      totalSeconds: {
                        $sum: {
                          $cond: [{ $isNumber: "$seconds" }, "$seconds", 0],
                        },
                      },
                      days: {
                        $addToSet: {
                          $dateToString: {
                            format: "%Y-%m-%d",
                            date: "$completedAt",
                            timezone: "Asia/Ho_Chi_Minh",
                          },
                        },
                      },
                    },
                  },
                ],
                byLevel: [
                  {
                    $group: {
                      _id: "$exam.level",
                      count: { $sum: 1 },
                      best: { $max: "$result.score" },
                    },
                  },
                ],
              },
            },
          ])
          .toArray();
        const overall = facets?.overall?.[0] || {};
        const totalCount = overall.totalCount || 0;
        const scoredCount = overall.scoredCount || 0;
        const scoreSum = overall.scoreSum || 0;
        const totalSeconds = overall.totalSeconds || 0;
        const dayList = Array.isArray(overall.days)
          ? overall.days.filter(Boolean)
          : [];
        const activeDays = dayList.length;
        const nowMs = Date.now();
        const { streak, longestStreak } = computeStreak(dayList, nowMs);
        const todayStr = VN_DAY_FMT.format(new Date(nowMs));
        const recent = await attempts
          .find(
            { owner },
            {
              projection: {
                "exam.title": 1,
                "exam.level": 1,
                "exam.questions": 1,
                answers: 1,
                "result.items": 1,
                count: 1,
                completedAt: 1,
              },
            },
          )
          .sort({ completedAt: -1, _id: 1 })
          .limit(100)
          .toArray();
        let todayCount = 0;
        let todayQuestions = 0;
        for (const rec of recent) {
          if (
            rec.completedAt &&
            VN_DAY_FMT.format(new Date(rec.completedAt)) === todayStr
          ) {
            todayCount++;
            todayQuestions += Number.isFinite(rec.count)
              ? rec.count
              : rec.exam?.questions?.length || 0;
          }
        }
        const { activeMistakes, skillStats } = collectMistakesAndSkills(recent);
        const levelMap = new Map(
          ["A1", "A2", "B1", "B2", "C1", "C2"].map((lvl) => [
            lvl,
            { level: lvl, count: 0, best: 0 },
          ]),
        );
        for (const row of facets?.byLevel || []) {
          const entry = levelMap.get(row._id);
          if (entry) {
            entry.count = row.count || 0;
            entry.best = Number.isFinite(row.best) ? row.best : 0;
          }
        }
        return {
          totalCount,
          averageScore: scoredCount ? Math.round(scoreSum / scoredCount) : 0,
          activeDays,
          streak,
          longestStreak,
          todayCount,
          todayQuestions,
          totalSeconds,
          mistakeCount: activeMistakes.length,
          skillStats,
          levelStats: [...levelMap.values()],
        };
      } catch {
        throw failure();
      }
    },
    async listMistakes(
      offset = 0,
      { search = "", level = "", skill = "", limit = 20 } = {},
    ) {
      try {
        const recent = await attempts
          .find(
            { owner },
            {
              projection: {
                "exam.title": 1,
                "exam.level": 1,
                "exam.questions": 1,
                answers: 1,
                "result.items": 1,
                completedAt: 1,
              },
            },
          )
          .sort({ completedAt: -1, _id: 1 })
          .limit(100)
          .toArray();
        const { activeMistakes } = collectMistakesAndSkills(recent);
        const byLevel = {};
        const bySkill = {};
        for (const item of activeMistakes) {
          byLevel[item.level] = (byLevel[item.level] || 0) + 1;
          bySkill[item.skill] = (bySkill[item.skill] || 0) + 1;
        }
        const filtered = activeMistakes.filter(
          (item) =>
            (!level || item.level === level) &&
            (!skill || item.skill === skill) &&
            foundIn(
              [
                item.prompt,
                item.context,
                item.correction,
                item.feedback,
                item.examTitle,
                item.studentAnswer,
              ],
              search,
            ),
        );
        const page = filtered.slice(offset, offset + limit);
        return {
          mistakes: page,
          total: filtered.length,
          hasMore: filtered.length > offset + limit,
          summary: {
            total: activeMistakes.length,
            byLevel,
            bySkill,
          },
        };
      } catch {
        throw failure();
      }
    },
    async getMistakeQuestions({ level = "", skill = "", count = 10 } = {}) {
      try {
        const recent = await attempts
          .find(
            { owner },
            {
              projection: {
                "exam.title": 1,
                "exam.level": 1,
                "exam.questions": 1,
                answers: 1,
                "result.items": 1,
                completedAt: 1,
              },
            },
          )
          .sort({ completedAt: -1, _id: 1 })
          .limit(100)
          .toArray();
        const { activeMistakes } = collectMistakesAndSkills(recent);
        const matching = activeMistakes.filter(
          (item) =>
            (!level || item.level === level) &&
            (!skill || item.skill === skill),
        );
        if (!matching.length) {
          const error = new Error(
            "Chưa có câu sai nào phù hợp để ôn lại. Bạn đang làm rất tốt!",
          );
          error.status = 422;
          throw error;
        }
        // Prefer questions missed multiple times, then most recent.
        const sorted = [...matching].sort(
          (a, b) =>
            b.wrongCount - a.wrongCount ||
            new Date(b.completedAt || 0).getTime() -
              new Date(a.completedAt || 0).getTime(),
        );
        const picked = sorted.slice(0, Math.max(1, Math.min(50, count)));
        return {
          questions: picked.map((item, id) => ({
            id,
            prompt: item.prompt,
            context: item.context || "",
            type: item.type || "choice",
            options: Array.isArray(item.options) ? item.options : [],
            ...(item.tokens ? { tokens: item.tokens } : {}),
            ...(item.imageId ? { imageId: item.imageId } : {}),
            ...(item.audioId ? { audioId: item.audioId } : {}),
            ...(item.rubric ? { rubric: item.rubric } : {}),
            answer: item.correction,
            alternatives: [],
            hint: item.hint || "",
            explanation: item.feedback || "",
          })),
          source: "mistakes",
          level: level || picked[0].level || "A1",
        };
      } catch (error) {
        if (error.status === 422) throw error;
        throw failure();
      }
    },
    async getGrades(questions, answers, level, lang = "vi-ru") {
      const keys = questions.map((q) =>
        gradeKey(q, answers[q.id], level, lang),
      );
      let documents;
      try {
        documents = await grades.find({ _id: { $in: keys } }).toArray();
      } catch {
        throw failure();
      }
      const found = new Map(documents.map((doc) => [doc._id, doc]));
      return new Map(
        questions.flatMap((q, index) => {
          const item = found.get(keys[index]);
          return item
            ? [
                [
                  q.id,
                  {
                    score: item.score,
                    feedback: item.feedback,
                    correction: item.correction,
                  },
                ],
              ]
            : [];
        }),
      );
    },
    async saveGrades(questions, answers, items, level, lang = "vi-ru") {
      try {
        await grades.bulkWrite(
          items.map((item) => {
            const q = questions.find((q) => q.id === item.id);
            return {
              updateOne: {
                filter: { _id: gradeKey(q, answers[q.id], level, lang) },
                update: {
                  $setOnInsert: {
                    score: item.score,
                    feedback: item.feedback,
                    correction: item.correction,
                    createdAt: new Date(),
                  },
                },
                upsert: true,
              },
            };
          }),
          { ordered: false },
        );
      } catch {
        throw failure();
      }
    },
  };
}
