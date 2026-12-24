import { createHash, randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { profiles } from "../../shared/exercise-types.js";
import { foundIn } from "../../shared/text-match.js";
import { createAccountStore } from "../auth/accounts.mjs";
import { createProfileStore } from "../auth/profile-store.mjs";
import { DEFAULT_STORAGE_MB, createChatFiles } from "../chat/chat-files.mjs";
import { createChatStore } from "../chat/chat-store.mjs";
import { createActivityStore } from "../activity/activity-store.mjs";
import { createAdminStore } from "../admin/admin.mjs";
import { createBlogStore } from "../blog/blog-store.mjs";
import { createFeedbackStore } from "../blog/feedback-store.mjs";
import { createNotificationStore } from "../notifications/notification-store.mjs";
import {
  DEFAULT_STORAGE_MB as SOCIAL_STORAGE_MB,
  createSocialFiles,
} from "../social/social-files.mjs";
import { createSocialStore } from "../social/social-store.mjs";
import { questionContentOf, questionRevisionId } from "./question-hash.mjs";

export { questionContentOf, questionRevisionId };

export const CLUSTER = "cluster0.48ebnyh.mongodb.net";
export const DATABASE = "russian_trainer";
const VERSION = 1;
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

/**
 * Up to 21 documents from `offset`: a page of 20 and whether more follow.
 * Accents do not matter in a search, which MongoDB cannot do, so the texts
 * from `textsOf` are compared here.
 */
async function pageOf(cursor, order, offset, search, textsOf) {
  const sorted = cursor.sort(order);
  if (!search?.trim()) return sorted.skip(offset).limit(21).toArray();
  const documents = await sorted.toArray();
  return documents
    .filter((doc) => foundIn(textsOf(doc), search))
    .slice(offset, offset + 21);
}

export async function connectDatabase(username, password) {
  // Use driver auth options so special characters in credentials never enter a URI.
  const client = new MongoClient(
    `mongodb+srv://${CLUSTER}/?retryWrites=true&w=majority`,
    {
      auth: { username, password },
      authSource: "admin",
      appName: "Russo",
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 20000,
    },
  );
  try {
    await client.connect();
    const db = client.db(DATABASE);
    await db.command({ ping: 1 });
    const store = createExamStore(db, username);
    await store.initialize();
    const accounts = createAccountStore(db);
    await accounts.initialize();
    if (
      process.env.NODE_ENV === "development" &&
      process.env.DEV_ADMIN_USERNAME &&
      process.env.DEV_ADMIN_PASSWORD
    ) {
      await accounts.ensureDevAdmin(
        process.env.DEV_ADMIN_USERNAME,
        process.env.DEV_ADMIN_PASSWORD,
      );
    }
    const blog = createBlogStore(db);
    await blog.initialize();
    const feedback = createFeedbackStore(db);
    await feedback.initialize();
    const profile = createProfileStore(db);
    await profile.initialize();
    const chat = createChatStore(db);
    await chat.initialize();
    const chatFiles = createChatFiles(db, {
      maxBytes:
        (Number(process.env.CHAT_STORAGE_MB) || DEFAULT_STORAGE_MB) *
        1024 *
        1024,
    });
    await chatFiles.initialize();
    const social = createSocialStore(db, {
      files: createSocialFiles(db, {
        maxBytes:
          (Number(process.env.SOCIAL_STORAGE_MB) || SOCIAL_STORAGE_MB) *
          1024 *
          1024,
      }),
    });
    await social.initialize();
    const notifications = createNotificationStore(db);
    await notifications.initialize();
    const admin = createAdminStore(db);
    await admin.initialize();
    const activity = createActivityStore(db);
    await activity.initialize();
    return {
      store,
      accounts,
      blog,
      feedback,
      profile,
      chat,
      chatFiles,
      social,
      notifications,
      admin,
      activity,
      forUser: (id) => createExamStore(db, `app-user:${id}`),
      close: () => client.close(),
    };
  } catch {
    await client.close().catch(() => {});
    // Driver errors can contain connection details; never forward them to the browser/logs.
    throw new Error(
      "Không kết nối được MongoDB. Kiểm tra username, password, quyền readWrite trên russian_trainer và IP trong Atlas Network Access.",
    );
  }
}

export function createExamStore(db, namespace = "default") {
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
  async function saveQuestions(items) {
    const documents = new Map(
      items.map((q) => {
        const content = contentOf(q);
        return [
          questionId(q),
          { content, schemaVersion: 1, createdAt: new Date() },
        ];
      }),
    );
    if (documents.size)
      await questions.bulkWrite(
        [...documents].map(([_id, document]) => ({
          updateOne: {
            filter: { _id },
            update: { $setOnInsert: document },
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
      await exams.createIndex({
        version: 1,
        level: 1,
        topic: 1,
        count: 1,
        createdAt: -1,
      });
      await attempts.createIndex({ owner: 1, completedAt: -1, _id: 1 });
      await recordings.createIndex({ owner: 1, attemptId: 1, questionId: 1 });
      await examDrafts.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      await examDrafts.createIndex({ owner: 1, updatedAt: -1 });
      return migrateLegacyExams();
    },
    async seedExams(entries) {
      try {
        for (const entry of entries) {
          const _id = entry.seedId || `sample-v${VERSION}-${entry.level}`;
          if (await exams.findOne({ _id })) continue;
          const { questions: items, seedId: _seedId, ...metadata } = entry;
          const questionIds = await saveQuestions(items);
          await exams.updateOne(
            { _id },
            {
              $setOnInsert: {
                ...metadata,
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
          exams.find(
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
            { projection: { questions: 0, questionIds: 0 } },
          ),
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
        let ids = [
          ...new Set(matching.flatMap((exam) => exam.questionIds || [])),
        ];
        if (profile && profile !== "mixed") {
          const candidates = await questions
            .find({ _id: { $in: ids } })
            .toArray();
          ids = candidates
            .filter((doc) => profiles[profile].types.includes(doc.content.type))
            .map((doc) => doc._id);
        }
        const documents = await questions
          .aggregate([
            { $match: { _id: { $in: ids } } },
            { $sample: { size: count } },
          ])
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
          attempts.find(
            {
              owner,
              ...(level && { "exam.level": level }),
              ...(sessionMode && {
                "exam.sessionMode":
                  sessionMode === "exam" ? "exam" : { $ne: "exam" },
              }),
            },
            {
              projection: {
                "exam.title": 1,
                "exam.level": 1,
                "exam.mode": 1,
                "exam.source": 1,
                "exam.sessionMode": 1,
                "exam.hints": 1,
                "result.score": 1,
                count: 1,
                seconds: 1,
                completedAt: 1,
              },
            },
          ),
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
          const questionIds = await saveQuestions(pending.questions);
          await exams.updateOne(
            { _id: pending.id },
            {
              $setOnInsert: {
                version: VERSION,
                schemaVersion: 2,
                ...(profile ? { profile } : {}),
                title:
                  (profile ? profiles[profile].label : topic) + " · " + level,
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
        const records = await attempts
          .find(
            { owner },
            {
              projection: {
                "exam.level": 1,
                "result.score": 1,
                completedAt: 1,
                seconds: 1,
              },
            },
          )
          .toArray();
        const totalCount = records.length;
        let scoreSum = 0;
        let scoredCount = 0;
        let totalSeconds = 0;
        const daySet = new Set();
        const levelMap = new Map(
          ["A1", "A2", "B1", "B2", "C1", "C2"].map((lvl) => [
            lvl,
            { level: lvl, count: 0, best: 0 },
          ]),
        );
        for (const r of records) {
          const score = r.result?.score;
          if (Number.isFinite(score)) {
            scoreSum += score;
            scoredCount++;
          }
          if (Number.isFinite(r.seconds)) totalSeconds += r.seconds;
          if (r.completedAt) {
            const day = new Intl.DateTimeFormat("en-CA", {
              timeZone: "Asia/Ho_Chi_Minh",
            }).format(new Date(r.completedAt));
            daySet.add(day);
          }
          const lvl = r.exam?.level;
          const entry = levelMap.get(lvl);
          if (entry) {
            entry.count++;
            if (Number.isFinite(score) && score > entry.best)
              entry.best = score;
          }
        }
        return {
          totalCount,
          averageScore: scoredCount ? Math.round(scoreSum / scoredCount) : 0,
          activeDays: daySet.size,
          totalSeconds,
          levelStats: [...levelMap.values()],
        };
      } catch {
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
