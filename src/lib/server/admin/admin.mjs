import { createHash, randomUUID } from "node:crypto";
import { parseTabularText } from "../../shared/csv-parse.js";
import {
  LEVELS as ALLOWED_LEVELS,
  exerciseTypes,
  isChoice,
  skillLabels,
} from "../../shared/exercise-types.js";
import { escapeRegex, fold as foldText } from "../../shared/text-match.js";
import { fail } from "../http/errors.mjs";
import { offsetOf } from "../http/paging.mjs";
import { json } from "../http/respond.mjs";
import { activityGroups } from "../../shared/activity.js";
import {
  adminSections,
  hasPermissions,
  isTeacherUser,
  usesBlogOverview,
} from "../../shared/permissions.js";
import { questionContentOf, questionRevisionId } from "../db/question-hash.mjs";
import { bank as QUESTION_BANK } from "../banks/question-bank.mjs";
import { skillsBank } from "../banks/skills-bank.mjs";
import { prepareQuestionMedia } from "../media/exercise-media.mjs";
import { createBlogStore } from "../blog/blog-store.mjs";
import { createFeedbackStore } from "../blog/feedback-store.mjs";
import { csvCell } from "./csv.mjs";
import { createMenuStore } from "./menu-store.mjs";
import { createClassStore } from "../classroom/class-store.mjs";
import { ownerOf } from "../db/owner.mjs";

const ALLOWED_TIMEZONES = ["Asia/Ho_Chi_Minh", "UTC", "Europe/Moscow"];
const DAY_MS = 24 * 60 * 60 * 1000;
const AI_BLOG_DAILY_LIMIT = 30;
const aiBlogDailyUsage = new Map();

function checkAiBlogDailyLimit(userId, nowMs = Date.now()) {
  const entry = aiBlogDailyUsage.get(userId);
  if (!entry || entry.reset <= nowMs) {
    aiBlogDailyUsage.set(userId, { count: 1, reset: nowMs + DAY_MS });
    return;
  }
  if (entry.count >= AI_BLOG_DAILY_LIMIT) {
    throw fail(
      `Bạn đã đạt hạn mức tạo ${AI_BLOG_DAILY_LIMIT} bài viết AI trong ngày. Hãy thử lại vào ngày mai.`,
      429,
    );
  }
  entry.count++;
}
const LEVEL_RANK = Object.fromEntries(ALLOWED_LEVELS.map((l, i) => [l, i]));

function rawSearchOf(body) {
  const value = body.search ?? "";
  if (typeof value !== "string" || value.length > 120)
    throw fail("Từ khóa tối đa 120 ký tự.");
  return value.trim();
}

function normalizeAdminQuestion(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw fail("Dữ liệu câu hỏi không hợp lệ.");
  }
  const type = typeof raw.type === "string" ? raw.type.trim() : "choice";
  if (!Object.hasOwn(exerciseTypes, type)) {
    throw fail("Loại câu hỏi không hợp lệ.");
  }
  const prompt = typeof raw.prompt === "string" ? raw.prompt.trim() : "";
  if (!prompt || prompt.length > 1000) {
    throw fail("Nội dung câu hỏi cần 1–1000 ký tự.");
  }
  const answer = typeof raw.answer === "string" ? raw.answer.trim() : "";
  if (!answer || answer.length > 2000) {
    throw fail("Đáp án / bài mẫu cần 1–2000 ký tự.");
  }
  const context =
    typeof raw.context === "string" ? raw.context.trim().slice(0, 3000) : "";
  const hint =
    typeof raw.hint === "string" ? raw.hint.trim().slice(0, 1000) : "";
  const explanation =
    typeof raw.explanation === "string"
      ? raw.explanation.trim().slice(0, 2000)
      : "";
  const audioText =
    typeof raw.audioText === "string"
      ? raw.audioText.trim().slice(0, 2000)
      : "";
  const rubric =
    typeof raw.rubric === "string" ? raw.rubric.trim().slice(0, 2000) : "";
  const audioId =
    typeof raw.audioId === "string" && /^audio-[a-f0-9]{64}$/.test(raw.audioId)
      ? raw.audioId
      : "";

  let options = [];
  if (isChoice({ type })) {
    const cleanOpts = (Array.isArray(raw.options) ? raw.options : [])
      .map((o) => String(o || "").trim())
      .filter(Boolean);
    const dedup = [...new Set(cleanOpts)];
    if (!dedup.includes(answer)) dedup.unshift(answer);
    if (dedup.length < 2 || dedup.length > 6) {
      throw fail("Câu trắc nghiệm cần từ 2 đến 6 phương án lựa chọn.");
    }
    options = dedup;
  }

  const alternatives = (Array.isArray(raw.alternatives) ? raw.alternatives : [])
    .map((a) => String(a || "").trim())
    .filter(Boolean)
    .slice(0, 10);

  return questionContentOf({
    type,
    prompt,
    context,
    options,
    answer,
    alternatives,
    hint,
    explanation,
    ...(audioText ? { audioText } : {}),
    ...(audioId ? { audioId } : {}),
    ...(rubric ? { rubric } : {}),
  });
}

const MAX_UPLOAD_AUDIO_BYTES = 2 * 1024 * 1024;
const AUDIO_MIME_MAP = {
  "audio/mpeg": "audio/mpeg",
  "audio/mp3": "audio/mpeg",
  "audio/wav": "audio/wav",
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
  "audio/ogg": "audio/ogg",
};

function detectAudioMime(buf, declared) {
  if (buf.length < 12) return null;
  if (
    buf.subarray(0, 3).toString("ascii") === "ID3" ||
    (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
  ) {
    return "audio/mpeg";
  }
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WAVE"
  ) {
    return "audio/wav";
  }
  if (buf.subarray(0, 4).toString("ascii") === "OggS") {
    return "audio/ogg";
  }
  return AUDIO_MIME_MAP[String(declared || "").toLowerCase()] ? null : null;
}

function parseBulkQuestions(body) {
  const MAX_BULK = 200;
  if (Array.isArray(body.questions)) {
    return body.questions.slice(0, MAX_BULK);
  }
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) throw fail("Chưa có dữ liệu CSV hoặc JSON để nhập.");
  if (text.startsWith("[") || text.startsWith("{")) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw fail("JSON danh sách câu hỏi không hợp lệ.");
    }
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.questions)
        ? parsed.questions
        : null;
    if (!list)
      throw fail(
        "JSON phải là mảng câu hỏi hoặc đối tượng có trường questions.",
      );
    return list.slice(0, MAX_BULK);
  }
  const rows = parseTabularText(text);
  if (!rows.length) return [];
  const head = rows[0].map((v) => foldText(v));
  const hasHeader = head.includes("prompt") || head.includes("cau hoi");
  const start = hasHeader ? 1 : 0;
  return rows.slice(start, start + MAX_BULK).map((cols) => ({
    type: cols[0] || "choice",
    prompt: cols[1] || "",
    options: cols[2]
      ? cols[2]
          .split("|")
          .map((o) => o.trim())
          .filter(Boolean)
      : [],
    answer: cols[3] || "",
    hint: cols[4] || "",
    explanation: cols[5] || "",
    context: cols[6] || "",
    audioText: cols[7] || "",
  }));
}

function sampleSeedEntries() {
  return ALLOWED_LEVELS.map((level) => {
    const items = (QUESTION_BANK[level] || [])
      .slice(0, 50)
      .map(([prompt, options, answer, hint, explanation], idx) => ({
        id: idx,
        type: "choice",
        prompt,
        options,
        answer,
        hint,
        explanation,
      }));
    return {
      level,
      topic: "Tổng hợp",
      count: items.length,
      title: `Đề mẫu · ${level}`,
      types: ["choice"],
      questions: items,
    };
  });
}

function pickTimezone(raw) {
  return ALLOWED_TIMEZONES.includes(raw) ? raw : "Asia/Ho_Chi_Minh";
}

function dateKeyInTz(input, timeZone = "Asia/Ho_Chi_Minh") {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function addDaysKey(key, delta) {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function enumerateDateKeys(fromKey, toKey) {
  const keys = [];
  let cur = fromKey;
  while (cur <= toKey && keys.length < 95) {
    keys.push(cur);
    cur = addDaysKey(cur, 1);
  }
  return keys;
}

function resolveDateRange(body = {}, nowMs = Date.now()) {
  const timezone = pickTimezone(body.timezone);
  const todayKey = dateKeyInTz(nowMs, timezone);
  const range = ["7d", "30d", "month", "custom"].includes(body.range)
    ? body.range
    : "month";
  let fromKey;
  let toKey = todayKey;
  if (
    range === "custom" &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(body.from || "")) &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(body.to || "")) &&
    body.from <= body.to
  ) {
    fromKey = body.from;
    toKey = body.to;
  } else if (range === "7d") {
    fromKey = addDaysKey(todayKey, -6);
  } else if (range === "30d") {
    fromKey = addDaysKey(todayKey, -29);
  } else {
    fromKey = `${todayKey.slice(0, 8)}01`;
  }
  const keys = enumerateDateKeys(fromKey, toKey);
  if (keys.length === 0)
    return resolveDateRange({ range: "month", timezone }, nowMs);
  return {
    range,
    timezone,
    fromDate: keys[0],
    toDate: keys[keys.length - 1],
    keys,
  };
}

function searchOf(body) {
  const value = body.search ?? "";
  if (typeof value !== "string" || value.length > 120)
    throw fail("Từ khóa tối đa 120 ký tự.");
  return escapeRegex(value.trim());
}
function idOf(body) {
  if (typeof body.id !== "string" || !/^[a-zA-Z0-9_-]{1,90}$/.test(body.id))
    throw fail("Mã dữ liệu không hợp lệ.");
  return body.id;
}
const pageOf = async (collection, query, body, projection) => {
  const offset = offsetOf(body.offset);
  const [rows, total] = await Promise.all([
    collection
      .find(query, { projection })
      .sort({ createdAt: -1, completedAt: -1, _id: 1 })
      .skip(offset)
      .limit(20)
      .toArray(),
    collection.countDocuments(query),
  ]);
  return { rows, total, hasMore: offset + rows.length < total };
};
const questionSearchOf = (q) =>
  foldText(
    [
      q.prompt,
      q.context,
      q.answer,
      q.explanation,
      q.hint,
      q.audioText,
      ...(Array.isArray(q.options) ? q.options : []),
    ]
      .filter(Boolean)
      .join(" "),
  );

const OVERVIEW_CACHE_TTL_MS = 30 * 1000;
const OVERVIEW_CACHE_MAX = 20;

export function createAdminStore(db, now = Date.now, shared = {}) {
  const exams = db.collection("exams"),
    questions = db.collection("questions"),
    attempts = db.collection("attempts"),
    profiles = db.collection("user_profiles"),
    blogStore = shared.blogStore || createBlogStore(db),
    feedbackStore = shared.feedbackStore || createFeedbackStore(db),
    menuStore = shared.menuStore || createMenuStore(db, now),
    classStore = shared.classStore || createClassStore(db, now);
  const overviewCache = new Map();
  const clearOverviewCache = () => overviewCache.clear();

  async function loadProfileMap() {
    const docs = await profiles
      .find(
        {},
        {
          projection: {
            _id: 0,
            userId: 1,
            fullName: 1,
            email: 1,
            phone: 1,
            studyGoal: 1,
            bio: 1,
            avatarColor: 1,
            avatarFrame: 1,
            avatarUrl: 1,
            targetLevel: 1,
          },
        },
      )
      .toArray()
      .catch(() => []);
    return new Map(docs.map((p) => [p.userId, p]));
  }

  return {
    async blogOverview(user) {
      const canMod = hasPermissions(user, ["BLOG_MODERATE"]);
      const filter = canMod ? {} : { authorId: user.id };
      const [{ rows, statusCounts }, allBlogMeta] = await Promise.all([
        blogStore.listAdmin({
          limit: 6,
          authorId: canMod ? null : user.id,
        }),
        db
          .collection("blog_posts")
          .find(filter, { projection: { category: 1, level: 1 } })
          .toArray(),
      ]);
      const categoryBreakdown = {
        pronunciation: 0,
        grammar: 0,
        conversation: 0,
        roadmap: 0,
      };
      const levelCounts = new Map(ALLOWED_LEVELS.map((l) => [l, 0]));
      for (const p of allBlogMeta) {
        if (Object.hasOwn(categoryBreakdown, p.category)) {
          categoryBreakdown[p.category]++;
        }
        const lvl = String(p.level || "").toUpperCase();
        if (levelCounts.has(lvl)) {
          levelCounts.set(lvl, levelCounts.get(lvl) + 1);
        }
      }
      return {
        scope: "blog",
        postStatusBreakdown: statusCounts,
        categoryBreakdown,
        levelBreakdown: ALLOWED_LEVELS.map((level) => ({
          level,
          count: levelCounts.get(level) || 0,
        })),
        recentPosts: rows.map((p) => ({
          slug: p.slug,
          titleVi: p.titleVi,
          titleRu: p.titleRu,
          authorName: p.authorName,
          status: p.status,
          submittedAt: p.submittedAt,
          date: p.date,
        })),
      };
    },

    async overview(body = {}, users = []) {
      const { range, timezone, fromDate, toDate, keys } = resolveDateRange(
        body,
        now(),
      );
      const cacheKey = `${range}:${timezone}:${fromDate}:${toDate}:${users.length}`;
      if (body.action !== "export" && !body.fresh) {
        const hit = overviewCache.get(cacheKey);
        if (hit && hit.expiresAt > now()) return hit.data;
      }
      const activityLo = new Date(
        Date.parse(`${addDaysKey(fromDate, -1)}T00:00:00Z`),
      );
      const activityHi = new Date(
        Date.parse(`${addDaysKey(toDate, 1)}T23:59:59.999Z`),
      );
      const [
        examDocs,
        questionDocs,
        attemptDocs,
        assetCount,
        gradeCount,
        pendingData,
        blogDocs,
        feedbackDocs,
        activityDocs,
        classCount,
        assignmentCount,
        profileMap,
      ] = await Promise.all([
        exams
          .find(
            { version: 1 },
            { projection: { level: 1, archived: 1, origin: 1 } },
          )
          .toArray(),
        questions.find({}, { projection: { "content.type": 1 } }).toArray(),
        attempts
          .find(
            {},
            {
              projection: {
                "exam.level": 1,
                "exam.sessionMode": 1,
                "result.score": 1,
                completedAt: 1,
              },
            },
          )
          .toArray(),
        db.collection("assets").estimatedDocumentCount
          ? db.collection("assets").estimatedDocumentCount()
          : db.collection("assets").countDocuments({}),
        db.collection("grades").estimatedDocumentCount
          ? db.collection("grades").estimatedDocumentCount()
          : db.collection("grades").countDocuments({}),
        blogStore.listAdmin({ status: "pending", limit: 5, offset: 0 }),
        db
          .collection("blog_posts")
          .find(
            {},
            {
              projection: {
                status: 1,
                published: 1,
                category: 1,
                level: 1,
                publishedAt: 1,
                date: 1,
              },
            },
          )
          .toArray(),
        db
          .collection("feedbacks")
          .find({}, { projection: { status: 1, category: 1 } })
          .toArray(),
        db
          .collection("activity_log")
          .find(
            { at: { $gte: activityLo, $lte: activityHi } },
            { projection: { group: 1, kind: 1, at: 1 } },
          )
          .toArray()
          .catch(() => []),
        db
          .collection("classrooms")
          .countDocuments({ archived: { $ne: true } })
          .catch(() => 0),
        db
          .collection("class_assignments")
          .countDocuments({})
          .catch(() => 0),
        loadProfileMap(),
      ]);

      const statusCounts = pendingData.statusCounts;
      const examCount = examDocs.filter((e) => e.archived !== true).length;
      const archivedCount = examDocs.filter((e) => e.archived === true).length;
      const questionCount = questionDocs.length;
      const attemptCount = attemptDocs.length;

      const regCounts = new Map(keys.map((k) => [k, 0]));
      const attemptDayCounts = new Map(keys.map((k) => [k, 0]));
      const activityDayCounts = new Map(keys.map((k) => [k, 0]));
      const span = keys.length;
      const prevEnd = addDaysKey(fromDate, -1);
      const prevStart = addDaysKey(fromDate, -span);
      let newUsersInRange = 0;
      let prevUsersInRange = 0;
      const nowMs = now();
      const activeCutoff = nowMs - 30 * DAY_MS;
      let activeUsers30d = 0;
      let trackedActiveCount = 0;

      let activeAccountCount = 0;
      let lockedAccountCount = 0;
      let disabledAccountCount = 0;
      const roleCountMap = new Map();

      for (const u of users) {
        if (u.disabled) {
          disabledAccountCount++;
        } else if (u.lockedUntil && new Date(u.lockedUntil).getTime() > nowMs) {
          lockedAccountCount++;
        } else {
          activeAccountCount++;
        }
        const userRoles =
          Array.isArray(u.roles) && u.roles.length
            ? u.roles
            : [{ code: "student", name: "Người làm bài" }];
        const seenRoleCodes = new Set();
        for (const r of userRoles) {
          if (!r?.code || seenRoleCodes.has(r.code)) continue;
          seenRoleCodes.add(r.code);
          const cur = roleCountMap.get(r.code) || {
            code: r.code,
            name: r.name || r.code,
            count: 0,
          };
          cur.count++;
          roleCountMap.set(r.code, cur);
        }

        if (u.lastActiveAt) {
          trackedActiveCount++;
          if (
            !u.disabled &&
            new Date(u.lastActiveAt).getTime() >= activeCutoff
          ) {
            activeUsers30d++;
          }
        }
        const key = u.createdAt ? dateKeyInTz(u.createdAt, timezone) : null;
        if (!key) continue;
        if (key >= fromDate && key <= toDate) {
          newUsersInRange++;
          regCounts.set(key, (regCounts.get(key) || 0) + 1);
        } else if (key >= prevStart && key <= prevEnd) {
          prevUsersInRange++;
        }
      }

      const growthPct =
        prevUsersInRange > 0
          ? Math.round(
              ((newUsersInRange - prevUsersInRange) / prevUsersInRange) * 1000,
            ) / 10
          : null;

      // Exams by CEFR level & origin
      const examsByLevel = new Map(ALLOWED_LEVELS.map((l) => [l, 0]));
      const examsByOrigin = { sample: 0, ai: 0, admin: 0 };
      for (const ex of examDocs) {
        if (ex.archived === true) continue;
        const lvl = String(ex.level || "").toUpperCase();
        if (examsByLevel.has(lvl)) {
          examsByLevel.set(lvl, examsByLevel.get(lvl) + 1);
        }
        const origin = ["sample", "ai", "admin"].includes(ex.origin)
          ? ex.origin
          : "ai";
        examsByOrigin[origin]++;
      }

      // Questions by Russian skill
      const skillOrder = Object.keys(skillLabels);
      const skillCounts = Object.fromEntries(skillOrder.map((k) => [k, 0]));
      for (const q of questionDocs) {
        const type = q?.content?.type || "choice";
        const skill = exerciseTypes[type]?.skill || "language";
        if (Object.hasOwn(skillCounts, skill)) skillCounts[skill]++;
        else skillCounts.language++;
      }
      const questionSkillBreakdown = skillOrder.map((skill) => ({
        skill,
        count: skillCounts[skill] || 0,
      }));

      // Attempts by date, CEFR level, score band, and mode
      const attemptsByLevel = new Map(
        ALLOWED_LEVELS.map((l) => [l, { count: 0, sum: 0, scored: 0 }]),
      );
      let attemptsInRange = 0;
      let prevAttemptsInRange = 0;
      let totalScoreSum = 0;
      let totalScoredCount = 0;
      let practiceAttemptCount = 0;
      let examAttemptCount = 0;
      const scoreDistribution = {
        excellent: 0,
        good: 0,
        average: 0,
        needsWork: 0,
        unscored: 0,
      };
      for (const att of attemptDocs) {
        const mode = att?.exam?.sessionMode;
        if (mode === "exam") examAttemptCount++;
        else practiceAttemptCount++;

        const score = att?.result?.score;
        if (Number.isFinite(score)) {
          totalScoreSum += score;
          totalScoredCount++;
          if (score >= 85) scoreDistribution.excellent++;
          else if (score >= 70) scoreDistribution.good++;
          else if (score >= 50) scoreDistribution.average++;
          else scoreDistribution.needsWork++;
        } else {
          scoreDistribution.unscored++;
        }

        const lvl = String(att?.exam?.level || "").toUpperCase();
        if (attemptsByLevel.has(lvl)) {
          const entry = attemptsByLevel.get(lvl);
          entry.count++;
          if (Number.isFinite(score)) {
            entry.sum += score;
            entry.scored++;
          }
        }

        const key = att.completedAt
          ? dateKeyInTz(att.completedAt, timezone)
          : null;
        if (key) {
          if (key >= fromDate && key <= toDate) {
            attemptsInRange++;
            attemptDayCounts.set(key, (attemptDayCounts.get(key) || 0) + 1);
          } else if (key >= prevStart && key <= prevEnd) {
            prevAttemptsInRange++;
          }
        }
      }

      const averageScore =
        totalScoredCount > 0
          ? Math.round((totalScoreSum / totalScoredCount) * 10) / 10
          : null;

      const cefrBreakdown = ALLOWED_LEVELS.map((level) => {
        const att = attemptsByLevel.get(level);
        return {
          level,
          exams: examsByLevel.get(level) || 0,
          attempts: att.count,
          avgScore:
            att.scored > 0
              ? Math.round((att.sum / att.scored) * 10) / 10
              : null,
        };
      });

      // Blog metadata & categories
      let blogCount = 0;
      let publishedInRange = 0;
      const blogCategoryBreakdown = {
        pronunciation: 0,
        grammar: 0,
        conversation: 0,
        roadmap: 0,
      };
      const blogLevelCounts = new Map(ALLOWED_LEVELS.map((l) => [l, 0]));
      for (const post of blogDocs) {
        if (post.published !== false) blogCount++;
        if (Object.hasOwn(blogCategoryBreakdown, post.category)) {
          blogCategoryBreakdown[post.category]++;
        }
        const lvl = String(post.level || "").toUpperCase();
        if (blogLevelCounts.has(lvl)) {
          blogLevelCounts.set(lvl, blogLevelCounts.get(lvl) + 1);
        }
        const isPublished =
          post.status === "published" ||
          (post.status === undefined && post.published !== false);
        if (!isPublished) continue;
        const key = post.publishedAt
          ? dateKeyInTz(post.publishedAt, timezone)
          : /^\d{4}-\d{2}-\d{2}$/.test(String(post.date || ""))
            ? String(post.date)
            : null;
        if (key && key >= fromDate && key <= toDate) {
          publishedInRange++;
        }
      }

      // Feedback breakdown
      let feedbackCount = 0;
      let feedbackDoneCount = 0;
      const feedbackByCategory = {
        lesson: 0,
        exam: 0,
        feature: 0,
        bug: 0,
        report: 0,
        other: 0,
      };
      for (const fb of feedbackDocs) {
        if (fb.status === "done") feedbackDoneCount++;
        else if (fb.status === "new") feedbackCount++;
        const cat = Object.hasOwn(feedbackByCategory, fb.category)
          ? fb.category
          : "other";
        feedbackByCategory[cat]++;
      }

      // Activity log breakdown within the chosen range
      const groupKeys = Object.keys(activityGroups);
      const activityGroupCounts = Object.fromEntries(
        groupKeys.map((g) => [g, 0]),
      );
      let activityTotal = 0;
      let activityLogins = 0;
      let activitySubmissions = 0;
      for (const act of activityDocs) {
        const key = act.at ? dateKeyInTz(act.at, timezone) : null;
        if (!key || key < fromDate || key > toDate) continue;
        activityTotal++;
        activityDayCounts.set(key, (activityDayCounts.get(key) || 0) + 1);
        if (Object.hasOwn(activityGroupCounts, act.group)) {
          activityGroupCounts[act.group]++;
        }
        if (["login", "login-google", "register"].includes(act.kind)) {
          activityLogins++;
        } else if (act.kind === "exam-submit") {
          activitySubmissions++;
        }
      }

      const growthSeries = keys.map((date) => ({
        date,
        label: `${date.slice(8, 10)}/${date.slice(5, 7)}`,
        count: regCounts.get(date) || 0,
        attempts: attemptDayCounts.get(date) || 0,
        activity: activityDayCounts.get(date) || 0,
      }));

      const recentUsers = [...users]
        .sort(
          (a, b) =>
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime(),
        )
        .slice(0, 5)
        .map((u) => {
          const prof = profileMap.get(u.id);
          return {
            id: u.id,
            username: u.username,
            fullName: prof?.fullName || null,
            email: prof?.email || null,
            avatarColor: prof?.avatarColor || "crimson",
            avatarFrame: prof?.avatarFrame || "none",
            avatarUrl: prof?.avatarUrl || "",
            roles: u.roles,
            disabled: !!u.disabled,
            lockedUntil: u.lockedUntil || null,
            createdAt: u.createdAt,
          };
        });

      const pendingPreview = pendingData.rows.slice(0, 5).map((p) => ({
        slug: p.slug,
        titleVi: p.titleVi,
        titleRu: p.titleRu,
        authorName: p.authorName,
        categoryLabel: p.categoryLabel,
        submittedAt: p.submittedAt,
        date: p.date,
        version: p.version,
      }));

      const result = {
        examCount,
        archivedCount,
        questionCount,
        attemptCount,
        assetCount,
        gradeCount,
        blogCount,
        feedbackCount,
        classCount,
        assignmentCount,
        range,
        timezone,
        fromDate,
        toDate,
        kpis: {
          totalUsers: users.length,
          activeUsers30d,
          trackedActiveCount,
          pendingPosts: statusCounts.pending + statusCounts.revisions,
          publishedPosts: statusCounts.published,
          publishedInRange,
          newUsersInRange,
          prevUsersInRange,
          growthPct,
          attemptsInRange,
          prevAttemptsInRange,
          averageScore,
          totalActivityInRange: activityTotal,
          classCount,
          assignmentCount,
        },
        growthSeries,
        postStatusBreakdown: statusCounts,
        cefrBreakdown,
        scoreDistribution: {
          ...scoreDistribution,
          scoredTotal: totalScoredCount,
          total: attemptCount,
          averageScore,
          practiceCount: practiceAttemptCount,
          examCount: examAttemptCount,
        },
        questionSkillBreakdown,
        examsByOrigin,
        activityBreakdown: {
          total: activityTotal,
          logins: activityLogins,
          submissions: activitySubmissions,
          groups: activityGroupCounts,
        },
        userBreakdown: {
          total: users.length,
          active: activeAccountCount,
          locked: lockedAccountCount,
          disabled: disabledAccountCount,
          roles: [...roleCountMap.values()].sort((a, b) => b.count - a.count),
        },
        blogCategoryBreakdown,
        blogLevelBreakdown: ALLOWED_LEVELS.map((level) => ({
          level,
          count: blogLevelCounts.get(level) || 0,
        })),
        feedbackBreakdown: {
          total: feedbackDocs.length,
          new: feedbackCount,
          done: feedbackDoneCount,
          byCategory: feedbackByCategory,
        },
        recentUsers,
        pendingPreview,
      };
      if (body.action !== "export") {
        if (overviewCache.size >= OVERVIEW_CACHE_MAX) {
          overviewCache.delete(overviewCache.keys().next().value);
        }
        overviewCache.set(cacheKey, {
          expiresAt: now() + OVERVIEW_CACHE_TTL_MS,
          data: result,
        });
      }

      if (body.action === "export") {
        const lines = [
          [
            "Bao cao quan tri Russo",
            `Ky: ${fromDate} -> ${toDate}`,
            `Mui gio: ${timezone}`,
          ]
            .map(csvCell)
            .join(","),
          ["Thoi diem xuat", new Date(now()).toISOString()]
            .map(csvCell)
            .join(","),
          "",
          ["Chi so", "Gia tri", "Ghi chu"].map(csvCell).join(","),
          [
            "Tong nguoi dung (hien tai)",
            users.length,
            "Bao gom tai khoan bi khoa",
          ]
            .map(csvCell)
            .join(","),
          [
            "Dang hoat dong (30 ngay)",
            activeUsers30d,
            `Da ghi nhan hoat dong: ${trackedActiveCount}`,
          ]
            .map(csvCell)
            .join(","),
          [
            "Nguoi dung moi trong ky",
            newUsersInRange,
            `${fromDate} -> ${toDate}`,
          ]
            .map(csvCell)
            .join(","),
          [
            "Bai tap da nop trong ky",
            attemptsInRange,
            `Tong luot lam: ${attemptCount}`,
          ]
            .map(csvCell)
            .join(","),
          [
            "Diem trung binh bai lam",
            averageScore ?? "Chua co",
            `Tong de hoat dong: ${examCount}`,
          ]
            .map(csvCell)
            .join(","),
          [
            "Bai viet cho duyet (hien tai)",
            statusCounts.pending + statusCounts.revisions,
            "",
          ]
            .map(csvCell)
            .join(","),
          [
            "Bai da xuat ban (hien tai)",
            statusCounts.published,
            `Duyet trong ky: ${publishedInRange}`,
          ]
            .map(csvCell)
            .join(","),
          ["Bai bi tu choi", statusCounts.rejected, ""].map(csvCell).join(","),
          ["Ban nhap", statusCounts.draft, ""].map(csvCell).join(","),
          ["Bai da an", statusCounts.hidden, ""].map(csvCell).join(","),
          "",
          [
            "Ngay",
            "Tai khoan dang ky moi",
            "Bai tap da nop",
            "Su kien he thong",
          ]
            .map(csvCell)
            .join(","),
          ...growthSeries.map((pt) =>
            [pt.date, pt.count, pt.attempts, pt.activity]
              .map(csvCell)
              .join(","),
          ),
          "",
          ["Trinh do CEFR", "So de", "Luot lam bai", "Diem trung binh"]
            .map(csvCell)
            .join(","),
          ...cefrBreakdown.map((item) =>
            [item.level, item.exams, item.attempts, item.avgScore ?? ""]
              .map(csvCell)
              .join(","),
          ),
        ];
        return {
          csv: `\uFEFF${lines.join("\r\n")}`,
          filename: `russo-admin-report-${fromDate}-to-${toDate}.csv`,
        };
      }

      return result;
    },
    async usersList(body = {}, users = [], roles = [], resetRequests = []) {
      const profileMap = await loadProfileMap();
      const search = foldText(body.search);
      const usernameFilter = foldText(body.username);
      const fullNameFilter = foldText(body.fullName);
      const emailFilter = foldText(body.email);
      const levelFilter = String(body.targetLevel || "").trim();
      const roleCodes = Array.isArray(body.roles)
        ? body.roles.map((r) => String(r).trim()).filter(Boolean)
        : body.role
          ? [String(body.role).trim()]
          : [];
      const statusFilter = String(body.status || "all").trim();
      const tabFilter = ["all", "staff", "student"].includes(body.tab)
        ? body.tab
        : "all";
      const sortMode = [
        "NEWEST",
        "OLDEST",
        "USERNAME_ASC",
        "NAME_ASC",
        "ACTIVE_RECENT",
      ].includes(body.sort)
        ? body.sort
        : "NEWEST";

      const isStaffUser = (u) =>
        (u.roles || []).some(
          (r) =>
            r.code === "admin" || r.code === "teacher" || r.code !== "student",
        );

      const merged = users.map((u) => {
        const prof = profileMap.get(u.id);
        return {
          ...u,
          fullName: prof?.fullName || null,
          email: prof?.email || null,
          phone: prof?.phone || null,
          studyGoal: prof?.studyGoal || null,
          bio: prof?.bio || null,
          avatarColor: prof?.avatarColor || "crimson",
          avatarFrame: prof?.avatarFrame || "none",
          avatarUrl: prof?.avatarUrl || "",
          targetLevel: prof?.targetLevel || null,
          isStaff: isStaffUser(u),
        };
      });

      if (body.action === "detail") {
        const target = merged.find((u) => u.id === body.id);
        if (!target) throw fail("Không tìm thấy tài khoản.", 404);
        return {
          user: target,
          assignableRoles: roles.filter((r) => r.active !== false),
        };
      }

      const tabCounts = {
        all: merged.length,
        staff: merged.filter((u) => u.isStaff).length,
        student: merged.filter((u) => !u.isStaff).length,
      };

      const filtered = merged.filter((u) => {
        if (tabFilter === "staff" && !u.isStaff) return false;
        if (tabFilter === "student" && u.isStaff) return false;
        if (
          roleCodes.length &&
          !(u.roles || []).some((r) => roleCodes.includes(r.code))
        ) {
          return false;
        }
        if (statusFilter === "active" && (u.disabled || u.lockedUntil)) {
          return false;
        }
        if (statusFilter === "disabled" && !u.disabled) {
          return false;
        }
        if (statusFilter === "locked" && !u.lockedUntil) {
          return false;
        }
        if (levelFilter && u.targetLevel !== levelFilter) {
          return false;
        }
        if (usernameFilter && !foldText(u.username).includes(usernameFilter)) {
          return false;
        }
        if (
          fullNameFilter &&
          !foldText(u.fullName || "").includes(fullNameFilter)
        ) {
          return false;
        }
        if (emailFilter && !foldText(u.email || "").includes(emailFilter)) {
          return false;
        }
        if (search) {
          const hay = foldText(
            [
              u.username,
              u.fullName,
              u.email,
              u.targetLevel,
              ...(u.roles || []).map((r) => `${r.name} ${r.code}`),
            ]
              .filter(Boolean)
              .join(" "),
          );
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      filtered.sort((a, b) => {
        if (sortMode === "USERNAME_ASC") {
          return a.username.localeCompare(b.username, "vi");
        }
        if (sortMode === "NAME_ASC") {
          return (a.fullName || a.username).localeCompare(
            b.fullName || b.username,
            "vi",
          );
        }
        if (sortMode === "OLDEST") {
          return (
            new Date(a.createdAt || 0).getTime() -
            new Date(b.createdAt || 0).getTime()
          );
        }
        if (sortMode === "ACTIVE_RECENT") {
          return (
            new Date(b.lastActiveAt || 0).getTime() -
            new Date(a.lastActiveAt || 0).getTime()
          );
        }
        return (
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
        );
      });

      if (body.action === "export") {
        const lines = [
          [
            "STT",
            "Tai khoan",
            "Ho ten",
            "Email",
            "Dien thoai",
            "Trinh do muc tieu",
            "Vai tro",
            "Trang thai",
            "Ngay tham gia",
            "Hoat dong gan nhat",
          ]
            .map(csvCell)
            .join(","),
          ...filtered.map((u, idx) =>
            [
              idx + 1,
              u.username,
              u.fullName || "",
              u.email || "",
              u.phone || "",
              u.targetLevel || "",
              (u.roles || []).map((r) => r.name || r.code).join("; "),
              u.disabled
                ? "Da khoa quan tri"
                : u.lockedUntil
                  ? "Tam khoa dang nhap"
                  : "Hoat dong",
              u.createdAt ? new Date(u.createdAt).toISOString() : "",
              u.lastActiveAt ? new Date(u.lastActiveAt).toISOString() : "",
            ]
              .map(csvCell)
              .join(","),
          ),
        ];
        return {
          csv: `\uFEFF${lines.join("\r\n")}`,
          filename: `russo-users-${new Date(now()).toISOString().slice(0, 10)}.csv`,
          total: filtered.length,
        };
      }

      const offset = offsetOf(body.offset);
      const limit = Math.min(100, Math.max(1, Number(body.limit) || 20));
      const rows = filtered.slice(offset, offset + limit);
      const assignableRoles = roles.filter((r) => r.active !== false);

      return {
        users: rows,
        rows,
        total: filtered.length,
        hasMore: offset + rows.length < filtered.length,
        tabCounts,
        summary: {
          total: merged.length,
          active: merged.filter((u) => !u.disabled && !u.lockedUntil).length,
          disabled: merged.filter((u) => u.disabled).length,
          locked: merged.filter((u) => !u.disabled && !!u.lockedUntil).length,
        },
        assignableRoles,
        roles: assignableRoles,
        resetRequests,
      };
    },
    async exams(body, { store } = {}) {
      const action = body.action || "list";
      if (action === "import") {
        const rawList = parseBulkQuestions(body);
        if (!rawList.length) throw fail("Không có câu hỏi hợp lệ nào để nhập.");
        const level = ALLOWED_LEVELS.includes(body.level) ? body.level : "A1";
        const timestamp = new Date(now());
        const importedIds = [];
        const importedTypes = new Set();
        const errors = [];
        for (let i = 0; i < rawList.length; i += 1) {
          try {
            const content = normalizeAdminQuestion(rawList[i]);
            const _id = questionRevisionId(content);
            await questions.updateOne(
              { _id },
              {
                $setOnInsert: {
                  content,
                  type: content.type,
                  searchText: questionSearchOf(content),
                  schemaVersion: 1,
                  createdAt: timestamp,
                },
                $addToSet: { levels: level },
              },
              { upsert: true },
            );
            if (!importedIds.includes(_id)) importedIds.push(_id);
            importedTypes.add(content.type);
          } catch (err) {
            errors.push(`Dòng ${i + 1}: ${err.message}`);
          }
        }
        if (!importedIds.length) {
          throw fail(
            errors[0] || "Không có câu hỏi nào đạt định dạng chuẩn.",
            400,
          );
        }
        let examId = null;
        const title =
          typeof body.title === "string" ? body.title.trim().slice(0, 120) : "";
        if (title) {
          examId = `imp-${randomUUID().slice(0, 12)}`;
          await exams.insertOne({
            _id: examId,
            version: 1,
            title,
            level,
            topic:
              typeof body.topic === "string" && body.topic.trim()
                ? body.topic.trim().slice(0, 80)
                : "Nhập hàng loạt",
            count: importedIds.length,
            types: [...importedTypes],
            questionIds: importedIds,
            origin: "admin",
            archived: false,
            createdAt: timestamp,
            updatedAt: timestamp,
          });
        }
        clearOverviewCache();
        return {
          imported: importedIds.length,
          skipped: errors.length,
          errors: errors.slice(0, 10),
          examId,
          questionIds: importedIds,
        };
      }
      if (action === "seed") {
        if (!store) throw fail("Chức năng nạp đề mẫu chưa khả dụng.", 503);
        const entries = [...sampleSeedEntries()];
        for (const level of ALLOWED_LEVELS) {
          const qs = await prepareQuestionMedia(skillsBank(level), store);
          entries.push({
            seedId: `skills-v1-${level}`,
            profile: "mixed",
            level,
            topic: "Tổng hợp",
            count: qs.length,
            title: `Bốn kỹ năng · ${level}`,
            types: [...new Set(qs.map((q) => q.type))],
            questions: qs,
          });
        }
        return store.seedExams(entries);
      }

      if (action === "create") {
        const title = typeof body.title === "string" ? body.title.trim() : "";
        if (!title || title.length > 160) {
          throw fail("Tên đề cần 1–160 ký tự.");
        }
        const topic =
          typeof body.topic === "string" && body.topic.trim()
            ? body.topic.trim().slice(0, 80)
            : "Tổng hợp";
        const level = body.level || "A1";
        if (!ALLOWED_LEVELS.includes(level)) {
          throw fail("Trình độ không hợp lệ.");
        }
        const rawList = Array.isArray(body.questions) ? body.questions : [];
        const existingIds = Array.isArray(body.questionIds)
          ? body.questionIds.filter(
              (qid) =>
                typeof qid === "string" && /^[a-zA-Z0-9_-]{1,90}$/.test(qid),
            )
          : [];
        if (!rawList.length && !existingIds.length) {
          throw fail("Cần ít nhất 1 câu hỏi để tạo bài tập.");
        }
        if (rawList.length + existingIds.length > 100) {
          throw fail("Mỗi bài tập tối đa 100 câu hỏi.");
        }

        const createdIds = [];
        const typesSet = new Set();
        const docsToUpsert = new Map();
        for (const item of rawList) {
          const content = normalizeAdminQuestion(item);
          const qid = questionRevisionId(content);
          createdIds.push(qid);
          typesSet.add(content.type);
          docsToUpsert.set(qid, {
            content,
            type: content.type,
            searchText: questionSearchOf(content),
            schemaVersion: 1,
            createdAt: new Date(now()),
          });
        }
        if (docsToUpsert.size) {
          await questions.bulkWrite(
            [...docsToUpsert].map(([_id, document]) => ({
              updateOne: {
                filter: { _id },
                update: {
                  $setOnInsert: document,
                  $addToSet: { levels: level },
                },
                upsert: true,
              },
            })),
            { ordered: false },
          );
        }
        let existingDocs = [];
        if (existingIds.length) {
          existingDocs = await questions
            .find({ _id: { $in: existingIds } })
            .toArray();
          for (const doc of existingDocs) {
            if (doc?.content?.type) typesSet.add(doc.content.type);
          }
        }
        const questionIds = [
          ...new Set([
            ...createdIds,
            ...existingDocs.map((d) => String(d._id)),
          ]),
        ];
        if (!questionIds.length) {
          throw fail("Không tìm thấy câu hỏi hợp lệ.");
        }

        const _id = `ex-${randomUUID().slice(0, 12)}`;
        const timestamp = new Date(now());
        await exams.insertOne({
          _id,
          version: 1,
          schemaVersion: 2,
          origin: "admin",
          profile: "mixed",
          level,
          topic,
          title,
          searchText: foldText(`${title} ${topic} ${level}`),
          count: questionIds.length,
          types: [...typesSet],
          questionIds,
          archived: false,
          createdAt: timestamp,
          updatedAt: timestamp,
        });
        clearOverviewCache();
        return {
          saved: true,
          exam: {
            id: _id,
            title,
            topic,
            level,
            origin: "admin",
            count: questionIds.length,
            archived: false,
            createdAt: timestamp,
          },
        };
      }

      if (action === "update") {
        const id = idOf(body);
        const update = {};
        if (body.title !== undefined) {
          if (
            typeof body.title !== "string" ||
            !body.title.trim() ||
            body.title.length > 160
          )
            throw fail("Tên đề cần 1–160 ký tự.");
          update.title = body.title.trim();
        }
        if (body.topic !== undefined) {
          if (
            typeof body.topic !== "string" ||
            !body.topic.trim() ||
            body.topic.length > 80
          )
            throw fail("Chủ đề cần 1–80 ký tự.");
          update.topic = body.topic.trim();
        }
        if (body.level !== undefined) {
          if (!ALLOWED_LEVELS.includes(body.level))
            throw fail("Trình độ không hợp lệ.");
          update.level = body.level;
        }
        if (body.archived !== undefined) {
          if (typeof body.archived !== "boolean")
            throw fail("Trạng thái đề không hợp lệ.");
          update.archived = body.archived;
        }

        if (body.addQuestion !== undefined) {
          const exam = await exams.findOne({ _id: id, version: 1 });
          if (!exam) throw fail("Không tìm thấy đề.", 404);
          const content = normalizeAdminQuestion(body.addQuestion);
          const qid = questionRevisionId(content);
          await questions.updateOne(
            { _id: qid },
            {
              $setOnInsert: {
                content,
                type: content.type,
                searchText: questionSearchOf(content),
                schemaVersion: 1,
                createdAt: new Date(now()),
              },
              ...(exam.level ? { $addToSet: { levels: exam.level } } : {}),
            },
            { upsert: true },
          );
          const nextIds = [...new Set([...(exam.questionIds || []), qid])];
          const nextTypes = [...new Set([...(exam.types || []), content.type])];
          update.questionIds = nextIds;
          update.count = nextIds.length;
          update.types = nextTypes;
        }

        if (body.removeQuestionId !== undefined) {
          const exam = await exams.findOne({ _id: id, version: 1 });
          if (!exam) throw fail("Không tìm thấy đề.", 404);
          const remId = String(body.removeQuestionId);
          const nextIds = (exam.questionIds || []).filter((q) => q !== remId);
          if (!nextIds.length) {
            throw fail("Bài tập phải có ít nhất 1 câu hỏi.");
          }
          update.questionIds = nextIds;
          update.count = nextIds.length;
        }

        if (!Object.keys(update).length)
          throw fail("Chưa chọn thông tin cần cập nhật.");
        if (
          update.title !== undefined ||
          update.topic !== undefined ||
          update.level !== undefined
        ) {
          const current = await exams.findOne({ _id: id, version: 1 });
          if (current) {
            update.searchText = foldText(
              `${update.title ?? current.title ?? ""} ${update.topic ?? current.topic ?? ""} ${update.level ?? current.level ?? ""}`,
            );
          }
        }
        const result = await exams.updateOne(
          { _id: id, version: 1 },
          { $set: { ...update, updatedAt: new Date(now()) } },
        );
        if (!result.matchedCount) throw fail("Không tìm thấy đề.", 404);
        clearOverviewCache();
        const { title } = await exams.findOne({ _id: id, version: 1 });
        return { saved: true, title };
      }

      if (action === "delete") {
        const id = idOf(body);
        const exam = await exams.findOne({ _id: id, version: 1 });
        const result = await exams.deleteOne({ _id: id, version: 1 });
        if (!result.deletedCount) throw fail("Không tìm thấy đề.", 404);
        clearOverviewCache();
        return { deleted: true, title: exam?.title };
      }

      if (action === "detail") {
        const exam = await exams.findOne({ _id: idOf(body), version: 1 });
        if (!exam) throw fail("Không tìm thấy đề.", 404);
        const docs = await questions
          .find({ _id: { $in: exam.questionIds || [] } })
          .toArray();
        const found = new Map(docs.map((q) => [q._id, q.content]));
        return {
          exam: {
            id: exam._id,
            title: exam.title || `${exam.topic} · ${exam.level}`,
            topic: exam.topic || "Tổng hợp",
            level: exam.level,
            origin: exam.origin || "ai",
            archived: !!exam.archived,
            createdAt: exam.createdAt,
            updatedAt: exam.updatedAt || null,
            count: exam.count,
            questions: (exam.questionIds || []).map((id) => ({
              id,
              ...found.get(id),
              missing: !found.has(id),
            })),
          },
        };
      }

      if (action !== "list" && action !== "export")
        throw fail("Thao tác đề không hợp lệ.");

      const offset = offsetOf(body.offset);
      if (![undefined, "all", "active", "archived"].includes(body.state))
        throw fail("Bộ lọc đề không hợp lệ.");
      if (body.level && !ALLOWED_LEVELS.includes(body.level))
        throw fail("Trình độ không hợp lệ.");
      if (
        body.origin &&
        !["all", "sample", "ai", "admin"].includes(body.origin)
      )
        throw fail("Nguồn đề không hợp lệ.");
      const search = foldText(rawSearchOf(body));

      const [allExams, totalQuestions] = await Promise.all([
        exams
          .find(
            { version: 1 },
            { projection: { questions: 0, questionIds: 0 } },
          )
          .toArray(),
        questions.countDocuments({}),
      ]);

      const normalized = allExams.map(
        ({
          _id,
          title,
          topic,
          level,
          count,
          createdAt,
          updatedAt,
          archived,
          origin,
          types,
        }) => ({
          id: String(_id),
          title: title || `${topic} · ${level}`,
          topic: topic || "Tổng hợp",
          level: level || "A1",
          count: count || 0,
          createdAt,
          updatedAt: updatedAt || null,
          archived: !!archived,
          origin: origin || "ai",
          types: types || [],
        }),
      );

      const tabCounts = {
        all: normalized.length,
        active: normalized.filter((e) => !e.archived).length,
        archived: normalized.filter((e) => e.archived).length,
      };

      const state = body.state || "all";
      const levelFilter = body.level || "";
      const originFilter =
        body.origin && body.origin !== "all" ? body.origin : "";

      const filtered = normalized.filter((e) => {
        if (state === "active" && e.archived) return false;
        if (state === "archived" && !e.archived) return false;
        if (levelFilter && e.level !== levelFilter) return false;
        if (originFilter && e.origin !== originFilter) return false;
        if (search) {
          const hay = foldText(
            `${e.title} ${e.topic} ${e.level} ${e.origin} ${e.id}`,
          );
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      const sortMode = body.sort || "NEWEST";
      filtered.sort((a, b) => {
        if (sortMode === "OLDEST") {
          return (
            new Date(a.createdAt || 0).getTime() -
            new Date(b.createdAt || 0).getTime()
          );
        }
        if (sortMode === "TITLE_ASC") {
          return a.title.localeCompare(b.title, "vi");
        }
        if (sortMode === "LEVEL_ASC") {
          return (
            (LEVEL_RANK[a.level] ?? 99) - (LEVEL_RANK[b.level] ?? 99) ||
            a.title.localeCompare(b.title, "vi")
          );
        }
        if (sortMode === "COUNT_DESC") {
          return (b.count || 0) - (a.count || 0);
        }
        return (
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
        );
      });

      if (action === "export") {
        const lines = [
          [
            "STT",
            "Ma de",
            "Tieu de",
            "Chu de",
            "Trinh do",
            "Nguon",
            "So cau",
            "Trang thai",
            "Ngay tao",
          ]
            .map(csvCell)
            .join(","),
          ...filtered.map((e, idx) =>
            [
              idx + 1,
              e.id,
              e.title,
              e.topic,
              e.level,
              e.origin,
              e.count,
              e.archived ? "Da an" : "Dang hien thi",
              e.createdAt ? new Date(e.createdAt).toISOString() : "",
            ]
              .map(csvCell)
              .join(","),
          ),
        ];
        return {
          csv: `\uFEFF${lines.join("\r\n")}`,
          filename: `russo-exams-${new Date(now()).toISOString().slice(0, 10)}.csv`,
          total: filtered.length,
        };
      }

      const limit = Math.min(100, Math.max(1, Number(body.limit) || 20));
      const rows = filtered.slice(offset, offset + limit);
      return {
        rows,
        total: filtered.length,
        hasMore: offset + rows.length < filtered.length,
        tabCounts,
        summary: {
          ...tabCounts,
          totalQuestions,
        },
        totalQuestions,
      };
    },
    async questions(body) {
      const action = body.action || "list";
      if (action === "upload-audio") {
        const raw = typeof body.data === "string" ? body.data.trim() : "";
        if (!raw) throw fail("Chưa chọn tệp âm thanh.");
        const match = raw.match(/^data:([^;]+);base64,(.+)$/s);
        const declaredMime = match ? match[1] : body.mime || "";
        const b64 = (match ? match[2] : raw).replace(/\s+/g, "");
        const buf = Buffer.from(b64, "base64");
        if (!buf.length) throw fail("Tệp âm thanh rỗng hoặc không hợp lệ.");
        if (buf.length > MAX_UPLOAD_AUDIO_BYTES) {
          throw fail("Tệp âm thanh tối đa 2 MB.");
        }
        const mime = detectAudioMime(buf, declaredMime);
        if (!mime) {
          throw fail("Chỉ hỗ trợ tệp âm thanh MP3, WAV hoặc OGG hợp lệ.");
        }
        const hash = createHash("sha256").update(buf).digest("hex");
        const audioId = `audio-${hash}`;
        const assetsCol = db.collection("assets");
        await assetsCol.updateOne(
          { _id: audioId },
          {
            $setOnInsert: {
              _id: audioId,
              mime,
              data: buf.toString("base64"),
              size: buf.length,
              createdAt: new Date(now()),
            },
          },
          { upsert: true },
        );
        let linkedQuestionId = null;
        if (body.questionId) {
          const oldId = idOf({ id: body.questionId });
          const oldDoc = await questions.findOne({ _id: oldId });
          if (!oldDoc) throw fail("Không tìm thấy câu hỏi cần gắn audio.", 404);
          const nextContent = questionContentOf({
            ...oldDoc.content,
            audioId,
          });
          const nextId = questionRevisionId(nextContent);
          await questions.updateOne(
            { _id: nextId },
            {
              $setOnInsert: {
                content: nextContent,
                type: nextContent.type,
                searchText: questionSearchOf(nextContent),
                schemaVersion: 1,
                levels: oldDoc.levels || [],
                createdAt: new Date(now()),
              },
            },
            { upsert: true },
          );
          if (oldId !== nextId) {
            await exams.updateMany(
              { version: 1, questionIds: oldId },
              { $set: { "questionIds.$[elem]": nextId } },
              { arrayFilters: [{ elem: oldId }] },
            );
          }
          linkedQuestionId = nextId;
        }
        return {
          audioId,
          mime,
          size: buf.length,
          url: `/api/assets/${audioId}`,
          linkedQuestionId,
        };
      }
      if (action === "create") {
        const content = normalizeAdminQuestion(body);
        const _id = questionRevisionId(content);
        const timestamp = new Date(now());
        await questions.updateOne(
          { _id },
          {
            $setOnInsert: {
              content,
              type: content.type,
              searchText: questionSearchOf(content),
              schemaVersion: 1,
              createdAt: timestamp,
            },
            ...(body.examId ? {} : {}),
          },
          { upsert: true },
        );
        if (body.examId) {
          const examId = idOf({ id: body.examId });
          const exam = await exams.findOne({ _id: examId, version: 1 });
          if (!exam) throw fail("Không tìm thấy bài tập cần gắn câu hỏi.", 404);
          if (exam.level) {
            await questions.updateOne(
              { _id },
              { $addToSet: { levels: exam.level } },
            );
          }
          const nextIds = [...new Set([...(exam.questionIds || []), _id])];
          const nextTypes = [...new Set([...(exam.types || []), content.type])];
          await exams.updateOne(
            { _id: examId, version: 1 },
            {
              $set: {
                questionIds: nextIds,
                count: nextIds.length,
                types: nextTypes,
                updatedAt: timestamp,
              },
            },
          );
        }
        clearOverviewCache();
        return {
          saved: true,
          question: { id: _id, ...content, createdAt: timestamp },
        };
      }

      if (action === "delete") {
        const id = idOf(body);
        const referencing = await exams
          .find({ version: 1, questionIds: id })
          .toArray();
        for (const ex of referencing) {
          if ((ex.questionIds || []).length <= 1) {
            throw fail(
              `Câu hỏi đang là câu duy nhất của đề "${ex.title || ex._id}". Hãy ẩn hoặc xóa đề trước.`,
              409,
            );
          }
        }
        for (const ex of referencing) {
          const nextIds = (ex.questionIds || []).filter((q) => q !== id);
          await exams.updateOne(
            { _id: ex._id, version: 1 },
            {
              $set: {
                questionIds: nextIds,
                count: nextIds.length,
                updatedAt: new Date(now()),
              },
            },
          );
        }
        const question = await questions.findOne({ _id: id });
        const res = await questions.deleteOne({ _id: id });
        if (!res.deletedCount) throw fail("Không tìm thấy câu hỏi.", 404);
        clearOverviewCache();
        return { deleted: true, title: question?.content?.prompt };
      }

      if (action !== "list" && action !== "export")
        throw fail("Thao tác câu hỏi không hợp lệ.");

      const offset = offsetOf(body.offset);
      if (body.type && !Object.hasOwn(exerciseTypes, body.type))
        throw fail("Loại câu hỏi không hợp lệ.");
      if (body.level && !ALLOWED_LEVELS.includes(body.level))
        throw fail("Trình độ không hợp lệ.");
      const search = foldText(rawSearchOf(body));

      const [allQuestions, examRefs] = await Promise.all([
        questions.find({}).toArray(),
        exams
          .find(
            { version: 1 },
            { projection: { _id: 1, title: 1, level: 1, questionIds: 1 } },
          )
          .toArray(),
      ]);

      const usageMap = new Map();
      for (const ex of examRefs) {
        for (const qid of ex.questionIds || []) {
          let entry = usageMap.get(qid);
          if (!entry) {
            entry = { count: 0, levels: new Set(), titles: [] };
            usageMap.set(qid, entry);
          }
          entry.count++;
          if (ex.level) entry.levels.add(ex.level);
          if (entry.titles.length < 3) {
            entry.titles.push(ex.title || String(ex._id));
          }
        }
      }

      const typeCounts = { all: allQuestions.length };
      for (const key of Object.keys(exerciseTypes)) typeCounts[key] = 0;

      const normalized = allQuestions.map(({ _id, content, createdAt }) => {
        const usage = usageMap.get(_id);
        const type = content?.type || "choice";
        if (Object.hasOwn(typeCounts, type)) typeCounts[type]++;
        return {
          id: String(_id),
          ...content,
          createdAt,
          examCount: usage?.count || 0,
          levels: usage ? [...usage.levels] : [],
          examTitles: usage?.titles || [],
        };
      });

      const typeFilter = body.type || "";
      const levelFilter = body.level || "";
      const filtered = normalized.filter((q) => {
        if (typeFilter && q.type !== typeFilter) return false;
        if (levelFilter && !q.levels.includes(levelFilter)) return false;
        if (search) {
          const hay = foldText(
            [
              q.prompt,
              q.context,
              q.answer,
              q.explanation,
              q.hint,
              q.audioText,
              ...(q.options || []),
            ]
              .filter(Boolean)
              .join(" "),
          );
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      const sortMode = body.sort || "NEWEST";
      filtered.sort((a, b) => {
        if (sortMode === "OLDEST") {
          return (
            new Date(a.createdAt || 0).getTime() -
            new Date(b.createdAt || 0).getTime()
          );
        }
        if (sortMode === "PROMPT_ASC") {
          return (a.prompt || "").localeCompare(b.prompt || "", "vi");
        }
        if (sortMode === "USED_DESC") {
          return (b.examCount || 0) - (a.examCount || 0);
        }
        return (
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
        );
      });

      if (action === "export") {
        const lines = [
          [
            "STT",
            "Ma cau hoi",
            "Loai bai tap",
            "Cau hoi",
            "Ngu canh",
            "Dap an",
            "So de su dung",
          ]
            .map(csvCell)
            .join(","),
          ...filtered.map((q, idx) =>
            [
              idx + 1,
              q.id,
              exerciseTypes[q.type]?.label || q.type,
              q.prompt || "",
              q.context || "",
              q.answer || "",
              q.examCount,
            ]
              .map(csvCell)
              .join(","),
          ),
        ];
        return {
          csv: `\uFEFF${lines.join("\r\n")}`,
          filename: `russo-questions-${new Date(now()).toISOString().slice(0, 10)}.csv`,
          total: filtered.length,
        };
      }

      const limit = Math.min(100, Math.max(1, Number(body.limit) || 20));
      const rows = filtered.slice(offset, offset + limit);
      return {
        rows,
        total: filtered.length,
        hasMore: offset + rows.length < filtered.length,
        typeCounts,
        summary: { total: normalized.length },
      };
    },
    async attempts(body, users) {
      const owners = new Map(users.map((u) => [ownerOf(u.id), u.username]));
      if (body.action === "detail") {
        const record = await attempts.findOne({ _id: idOf(body) });
        if (!record) throw fail("Không tìm thấy bài làm.", 404);
        return {
          record: {
            id: record._id,
            username: owners.get(record.owner) || "Dữ liệu cũ",
            exam: record.exam,
            answers: record.answers,
            result: record.result,
            date: record.completedAt,
            seconds: record.seconds,
          },
        };
      }
      if (body.action && body.action !== "list")
        throw fail("Thao tác bài làm không hợp lệ.");
      const query = {};
      if (body.userId) {
        if (!users.some((u) => u.id === body.userId))
          throw fail("Không tìm thấy tài khoản.", 404);
        query.owner = ownerOf(body.userId);
      }
      const page = await pageOf(attempts, query, body, {
        "exam.questions": 0,
        answers: 0,
        "result.items": 0,
      });
      return {
        ...page,
        rows: page.rows.map((r) => ({
          id: r._id,
          username: owners.get(r.owner) || "Dữ liệu cũ",
          title: r.exam.title,
          level: r.exam.level,
          sessionMode: r.exam.sessionMode,
          count: r.count,
          score: r.result.score,
          date: r.completedAt,
          seconds: r.seconds,
        })),
      };
    },
    async blog(body, env = {}, actor = null) {
      const action = body.action || "list";
      // Whoever cannot moderate works on their own articles only.
      const canModerate = hasPermissions(actor, ["BLOG_MODERATE"]);
      const writer = { id: actor.id, name: actor.username, canModerate };
      if (action === "seed") {
        if (!canModerate)
          throw fail("Tài khoản của bạn chưa được cấp quyền này.", 403);
        return blogStore.upsertSeed();
      }
      if (action === "create" || action === "generate") {
        if (action === "generate") checkAiBlogDailyLimit(actor.id);
        const profile = await profiles.findOne({ userId: actor.id });
        writer.name = profile?.fullName?.trim() || actor.username;
        return {
          post:
            action === "create"
              ? await blogStore.createPost(body, writer)
              : await blogStore.generatePostWithAi(env, body, writer),
        };
      }
      if (action === "update")
        return { post: await blogStore.updatePost(idOf(body), body, writer) };
      if (action === "delete") return blogStore.deletePost(idOf(body), writer);
      if (["approve", "reject", "hide"].includes(action)) {
        return {
          post: await blogStore.moderatePost({
            idOrSlug: idOf(body),
            action,
            expectedVersion: body.expectedVersion,
            reason: body.reason,
            actor,
            now,
          }),
        };
      }
      if (action === "detail") {
        const post = await blogStore.getBySlug(idOf(body), {
          includeUnpublished: true,
        });
        if (!post || (!canModerate && post.authorId !== actor.id))
          throw fail("Không tìm thấy bài viết.", 404);
        return { post };
      }
      if (action !== "list") throw fail("Thao tác bài viết không hợp lệ.");
      return blogStore.listAdmin({
        search: body.search,
        category: body.category,
        author: body.author,
        authorId: canModerate ? null : actor.id,
        status: body.status,
        state: body.state,
        dateFrom: body.dateFrom,
        dateTo: body.dateTo,
        offset: offsetOf(body.offset),
        limit: body.limit,
      });
    },
    async feedback(body) {
      const action = body.action || "list";
      if (action === "update") {
        return feedbackStore.updateStatus(
          idOf(body),
          body.status,
          body.adminReply,
        );
      }
      if (action === "delete") {
        return feedbackStore.remove(idOf(body));
      }
      if (action === "export") {
        const all = await feedbackStore.listAdmin({
          search: body.search,
          category: body.category,
          state: body.state,
          sort: body.sort,
          offset: 0,
          limit: 100,
        });
        const lines = [
          [
            "STT",
            "Phan loai",
            "Tieu de",
            "Noi dung",
            "Nguoi gui",
            "Vai tro",
            "Lien he",
            "Trang gui",
            "Trang thai",
            "Phan hoi quan tri",
            "Ngay gui",
          ]
            .map(csvCell)
            .join(","),
          ...all.rows.map((r, idx) =>
            [
              idx + 1,
              r.category || "",
              r.title || "",
              r.message || "",
              r.username || "",
              r.senderRole || "",
              r.contact || "",
              r.page || "",
              r.status === "done" ? "Da xu ly" : "Moi",
              r.adminReply || "",
              r.createdAt ? new Date(r.createdAt).toISOString() : "",
            ]
              .map(csvCell)
              .join(","),
          ),
        ];
        return {
          csv: `\uFEFF${lines.join("\r\n")}`,
          filename: `russo-feedback-${new Date(now()).toISOString().slice(0, 10)}.csv`,
          total: all.rows.length,
        };
      }
      if (action !== "list") throw fail("Thao tác góp ý không hợp lệ.");
      return feedbackStore.listAdmin({
        search: body.search,
        category: body.category,
        state: body.state,
        sort: body.sort,
        offset: offsetOf(body.offset),
        limit: body.limit,
      });
    },
    async initialize() {
      await Promise.all([menuStore.initialize(), classStore.initialize()]);
    },
    async classes(body, actor, users) {
      return classStore.manage(body, actor, users);
    },
    assignmentsDue: (from, to) => classStore.dueBetween(from, to),
    async studentAssignments(user) {
      return classStore.listForStudent(user);
    },
    async menu(user) {
      return menuStore.getMenuForUser(user);
    },
    async modules(body, roles) {
      const action = body.action || "list";
      if (action === "list") return menuStore.listModules(body, roles);
      return menuStore.manageModule(body);
    },
    async operations(body) {
      const action = body.action || "list";
      if (action === "list") return menuStore.listOperations(body);
      return menuStore.manageOperation(body);
    },
    async roleUsers(body, users, roles) {
      const code = typeof body.code === "string" ? body.code.trim() : "";
      const role = roles.find((r) => r.code === code);
      if (!role) throw fail("Không tìm thấy vai trò.", 404);
      const profileMap = await loadProfileMap();
      const mapRow = (u) => {
        const p = profileMap.get(u.id);
        return {
          id: u.id,
          username: u.username,
          fullName: p?.fullName || "",
          email: p?.email || "",
          phone: p?.phone || "",
          avatarColor: p?.avatarColor || "crimson",
          avatarFrame: p?.avatarFrame || "none",
          avatarUrl: p?.avatarUrl || "",
          disabled: !!u.disabled,
          isAdmin: !!u.isAdmin,
          roles: u.roles || [],
          permissions: u.permissions || [],
        };
      };
      const assignedUsers = [];
      const availableUsers = [];
      for (const u of users) {
        const holds = (u.roles || []).some((r) => r.code === code);
        if (holds) assignedUsers.push(mapRow(u));
        else availableUsers.push(mapRow(u));
      }
      return { role, assignedUsers, availableUsers };
    },
  };
}

// Operation codes needed by each action; an action that is not listed does not
// exist. Account and role actions are checked again inside the account store,
// against the rights the acting user holds at the moment of saving.
const ROUTES = {
  overview: { list: ["OVERVIEW_VIEW"], export: ["OVERVIEW_VIEW"] },
  users: {
    list: ["USER_VIEW"],
    detail: ["USER_VIEW"],
    export: ["USER_VIEW"],
    create: ["USER_CREATE"],
    update: ["USER_UPDATE"],
    unlock: ["USER_UPDATE"],
    password: ["USER_PASSWORD"],
    recovery: ["USER_PASSWORD"],
    "dismiss-reset": ["USER_PASSWORD"],
  },
  roles: {
    list: ["ROLE_VIEW"],
    users: ["ROLE_VIEW"],
    assign: ["USER_UPDATE", "ROLE_VIEW"],
    create: ["ROLE_MANAGE"],
    update: ["ROLE_MANAGE"],
    delete: ["ROLE_MANAGE"],
  },
  modules: {
    list: ["ROLE_VIEW"],
    create: ["ROLE_MANAGE"],
    update: ["ROLE_MANAGE"],
    toggle: ["ROLE_MANAGE"],
    delete: ["ROLE_MANAGE"],
  },
  operations: {
    list: ["ROLE_VIEW"],
    create: ["ROLE_MANAGE"],
    update: ["ROLE_MANAGE"],
    toggle: ["ROLE_MANAGE"],
    delete: ["ROLE_MANAGE"],
  },
  menu: { list: [] },
  exams: {
    list: ["EXAM_VIEW"],
    detail: ["EXAM_VIEW"],
    export: ["EXAM_VIEW"],
    create: ["EXAM_MANAGE"],
    update: ["EXAM_MANAGE"],
    delete: ["EXAM_MANAGE"],
    seed: ["EXAM_MANAGE"],
    import: ["EXAM_MANAGE"],
  },
  questions: {
    list: ["QUESTION_VIEW"],
    export: ["QUESTION_VIEW"],
    create: ["EXAM_MANAGE"],
    "upload-audio": ["EXAM_MANAGE"],
    delete: ["EXAM_MANAGE"],
  },
  classes: {
    list: ["CLASS_VIEW"],
    detail: ["CLASS_VIEW"],
    students: ["CLASS_VIEW"],
    exams: ["CLASS_VIEW"],
    submission: ["CLASS_VIEW"],
    recording: ["CLASS_VIEW"],
    export: ["CLASS_VIEW"],
    report: ["CLASS_VIEW"],
    create: ["CLASS_MANAGE"],
    update: ["CLASS_MANAGE"],
    delete: ["CLASS_MANAGE"],
    assign: ["ASSIGNMENT_MANAGE"],
    "remove-assignment": ["ASSIGNMENT_MANAGE"],
    "grade-submission": ["ASSIGNMENT_MANAGE"],
  },
  attempts: { list: ["ATTEMPT_VIEW"], detail: ["ATTEMPT_VIEW"] },
  blog: {
    list: ["BLOG_VIEW"],
    detail: ["BLOG_VIEW"],
    approve: ["BLOG_MODERATE"],
    reject: ["BLOG_MODERATE"],
    hide: ["BLOG_MODERATE"],
    create: ["BLOG_CREATE"],
    generate: ["BLOG_CREATE"],
    seed: ["BLOG_CREATE"],
    update: ["BLOG_UPDATE"],
    delete: ["BLOG_DELETE"],
  },
  feedback: {
    list: ["FEEDBACK_VIEW"],
    export: ["FEEDBACK_VIEW"],
    update: ["FEEDBACK_MANAGE"],
    delete: ["FEEDBACK_MANAGE"],
  },
  settings: { list: ["SETTINGS_VIEW"] },
  activity: { list: ["USER_ACTIVITY"], export: ["USER_ACTIVITY"] },
};

export async function handleAdmin(request, connection, user, env, notifier) {
  if (!user)
    return json(
      { error: "Hãy đăng nhập để tiếp tục.", code: "AUTH_REQUIRED" },
      401,
    );
  if (request.method !== "POST")
    return json({ error: "Phương thức không hỗ trợ." }, 405);
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      throw fail("Dữ liệu không hợp lệ.");
    }
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw fail("Dữ liệu không hợp lệ.");
    const section = new URL(request.url).pathname.slice("/api/admin/".length);
    if (!Object.hasOwn(ROUTES, section))
      throw fail("Không tìm thấy chức năng quản trị.", 404);
    const action = body.action || "list";
    if (typeof action !== "string" || !Object.hasOwn(ROUTES[section], action))
      throw fail("Thao tác quản trị không hợp lệ.");
    if (!hasPermissions(user, ROUTES[section][action]))
      return json(
        {
          error: "Tài khoản của bạn chưa được cấp quyền này.",
          code: "FORBIDDEN",
        },
        403,
      );
    if (
      isTeacherUser(user) &&
      ["users", "roles", "modules", "operations", "activity"].includes(section)
    ) {
      return json(
        {
          error:
            "Vai trò giáo viên không được phép sử dụng chức năng tài khoản và phân quyền.",
          code: "FORBIDDEN",
        },
        403,
      );
    }
    if (
      section === "menu" &&
      !user.isAdmin &&
      adminSections(user).length === 0
    ) {
      return json(
        {
          error: "Tài khoản của bạn chưa được cấp quyền truy cập quản trị.",
          code: "FORBIDDEN",
        },
        403,
      );
    }
    const { accounts } = connection;
    const users = await accounts.listUsers();
    switch (section) {
      case "overview":
        // The system report holds account data and is not for blog staff.
        if (usesBlogOverview(user)) {
          if (action !== "list")
            throw fail("Tài khoản của bạn chưa được cấp quyền này.", 403);
          return json(await connection.admin.blogOverview(user));
        }
        return json({
          ...(await (connection.admin?.overview(body, users) || {})),
          userCount: users.length,
          activeUserCount: users.filter((u) => !u.disabled).length,
        });
      case "users":
        if (action === "list" || action === "detail" || action === "export") {
          const roles = await accounts.listRoles();
          const resetRequests =
            action === "list" && hasPermissions(user, ["USER_PASSWORD"])
              ? await accounts.listResetRequests()
              : [];
          if (connection.admin?.usersList) {
            return json(
              await connection.admin.usersList(
                body,
                users,
                roles,
                resetRequests,
                user,
              ),
            );
          }
          return json({
            users,
            rows: users,
            total: users.length,
            hasMore: false,
            assignableRoles: roles.filter((r) => r.active !== false),
            roles,
            resetRequests,
          });
        }
        return json(await accounts.manageUser(body, user));
      case "roles": {
        if (action === "list") {
          const roles = await accounts.listRoles();
          const counts = new Map();
          for (const u of users) {
            for (const r of u.roles || []) {
              counts.set(r.code, (counts.get(r.code) || 0) + 1);
            }
          }
          return json({
            roles: roles.map((r) => ({
              ...r,
              userCount: counts.get(r.code) || 0,
            })),
          });
        }
        if (action === "users") {
          const roles = await accounts.listRoles();
          return json(await connection.admin.roleUsers(body, users, roles));
        }
        if (action === "assign") {
          const code = typeof body.code === "string" ? body.code.trim() : "";
          const targetId =
            typeof body.userId === "string" ? body.userId.trim() : "";
          const target = users.find((u) => u.id === targetId);
          if (!target) throw fail("Không tìm thấy tài khoản.", 404);
          const currentCodes = (target.roles || []).map((r) => r.code);
          const mode = body.mode === "remove" ? "remove" : "add";
          let nextCodes;
          if (mode === "remove") {
            nextCodes = currentCodes.filter((c) => c !== code);
            if (!nextCodes.length) {
              throw fail(
                "Tài khoản cần có ít nhất 1 vai trò; hãy gán vai trò khác trước khi gỡ.",
              );
            }
          } else {
            nextCodes = [...new Set([...currentCodes, code])];
          }
          return json(
            await accounts.manageUser(
              {
                action: "update",
                id: target.id,
                roles: nextCodes,
                disabled: target.disabled,
              },
              user,
            ),
          );
        }
        return json(await accounts.manageRole(body, user));
      }
      case "modules": {
        const roles = await accounts.listRoles();
        return json(await connection.admin.modules(body, roles));
      }
      case "operations":
        return json(await connection.admin.operations(body));
      case "menu":
        return json(await connection.admin.menu(user));
      case "exams":
        return json(
          await connection.admin.exams(body, { store: connection.store }),
        );
      case "questions":
        return json(await connection.admin.questions(body));
      case "classes": {
        const result = await connection.admin.classes(body, user, users);
        if (action === "assign")
          await notifier.assignmentGiven(
            result.assignment,
            result.studentIds,
            user,
          );
        if (action === "grade-submission")
          await notifier.assignmentGraded(result, user);
        return json(result);
      }
      case "attempts":
        return json({
          ...(await connection.admin.attempts(body, users)),
          // Names for the filter: this section does not require USER_VIEW.
          ...(action === "list"
            ? { users: users.map(({ id, username }) => ({ id, username })) }
            : {}),
        });
      case "blog": {
        const result = await connection.admin.blog(body, env, user);
        if (["create", "generate", "update"].includes(action))
          await notifier.postWritten(result.post, user);
        if (["approve", "reject", "hide"].includes(action))
          await notifier.postModerated(result.post, action, body.reason, user);
        return json(result);
      }
      case "feedback": {
        const result = await connection.admin.feedback(body);
        if (action === "update")
          await notifier.feedbackAnswered(
            result.feedback,
            body.adminReply,
            user,
          );
        return json(result);
      }
      case "activity":
        return json(await connection.activity[action](body, users));
      case "settings":
        return json({
          dbConnected: true,
          aiConfigured: !!env.OPENAI_API_KEY,
          model: env.OPENAI_MODEL || "gpt-4.1-mini",
          sessionHours: 12,
        });
    }
  } catch (error) {
    return json(
      {
        error: error.status
          ? error.message
          : "Không đọc hoặc lưu được dữ liệu quản trị. Hãy thử lại.",
      },
      error.status || 503,
    );
  }
}
