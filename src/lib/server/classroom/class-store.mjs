import { randomUUID } from "node:crypto";
import { exerciseTypes, LEVELS } from "../../shared/exercise-types.js";
import { isTeacherRoleCode } from "../../shared/permissions.js";
import { fold as foldText } from "../../shared/text-match.js";
import { csvCell } from "../admin/csv.mjs";
import { ownerOf } from "../db/owner.mjs";
import { fail } from "../http/errors.mjs";

const TIME_LIMITS = [0, 10, 20, 30, 45, 60];

function recomputeResultSummary(questions, items) {
  const scored = items.filter((item) => Number.isFinite(item.score));
  const pendingReview = items.filter((item) => item.needsReview).length;
  const skillMap = {};
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const item = items.find((x) => x.id === (q.id ?? i)) || items[i];
    const skill = exerciseTypes[q?.type]?.skill || "language";
    const bucket = (skillMap[skill] ??= {
      scoreSum: 0,
      graded: 0,
      total: 0,
    });
    bucket.total++;
    if (item && Number.isFinite(item.score)) {
      bucket.graded++;
      bucket.scoreSum += item.score;
    }
  }
  const skillScores = Object.fromEntries(
    Object.entries(skillMap).map(([skill, b]) => [
      skill,
      {
        score: b.graded ? Math.round(b.scoreSum / b.graded) : null,
        graded: b.graded,
        total: b.total,
      },
    ]),
  );
  return {
    score: scored.length
      ? Math.round(
          scored.reduce((sum, item) => sum + item.score, 0) / scored.length,
        )
      : null,
    gradedCount: scored.length,
    pendingReview,
    skillScores,
  };
}

function validLevel(raw, fallback = "A1") {
  const lvl = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  return LEVELS.includes(lvl) ? lvl : fallback;
}

function validDateString(raw) {
  const v = typeof raw === "string" ? raw.trim() : "";
  if (!v) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    throw fail("Hạn nộp cần theo định dạng YYYY-MM-DD.", 400);
  }
  return v;
}

function isLearnerAccount(u) {
  if (!u || u.isAdmin || u.disabled) return false;
  const codes = (u.roles || []).map((r) => r.code);
  if (!codes.length) return true;
  if (codes.includes("student")) return true;
  return !codes.some((c) => isTeacherRoleCode(c));
}

export function createClassStore(db, now = Date.now) {
  const classroomsCol = db.collection("classrooms");
  const assignmentsCol = db.collection("class_assignments");
  const examsCol = db.collection("exams");
  const attemptsCol = db.collection("attempts");
  const recordingsCol = db.collection("recordings");
  const profilesCol = db.collection("user_profiles");
  let nameMapCache = null; // { map, at }

  async function loadNameMap() {
    if (nameMapCache && now() - nameMapCache.at < 30000) {
      return nameMapCache.map;
    }
    const docs = await profilesCol
      .find({}, { projection: { _id: 0, userId: 1, fullName: 1 } })
      .toArray()
      .catch(() => []);
    const map = new Map(docs.map((d) => [d.userId, d.fullName || ""]));
    nameMapCache = { map, at: now() };
    return map;
  }

  function sanitizeStudentIds(rawIds, users = []) {
    if (!Array.isArray(rawIds)) return [];
    const allowed = new Set(users.filter(isLearnerAccount).map((u) => u.id));
    return [
      ...new Set(
        rawIds.filter((id) => typeof id === "string" && allowed.has(id)),
      ),
    ];
  }

  function assertOwnsClass(cls, actor) {
    if (!cls) throw fail("Không tìm thấy lớp học.", 404);
    if (actor.isAdmin || cls.teacherId === actor.id) return;
    throw fail("Bạn chỉ quản lý được các lớp học do mình tạo.", 403);
  }

  return {
    async initialize() {
      await Promise.all([
        classroomsCol.createIndex({ teacherId: 1, createdAt: -1 }),
        classroomsCol.createIndex({ studentIds: 1 }),
        assignmentsCol.createIndex({ classId: 1, createdAt: -1 }),
        assignmentsCol.createIndex({ dueAt: 1 }),
      ]);
    },

    async manage(body = {}, actor, users = []) {
      const action = body.action || "list";
      const userById = new Map(users.map((u) => [u.id, u]));
      const nameMap = await loadNameMap();

      const studentDirectory = () =>
        users
          .filter(isLearnerAccount)
          .map((u) => ({
            id: u.id,
            username: u.username,
            fullName: nameMap.get(u.id) || "",
          }))
          .sort((a, b) =>
            (a.fullName || a.username).localeCompare(
              b.fullName || b.username,
              "vi",
            ),
          );

      if (action === "students") {
        const search = foldText(body.search || "");
        const rows = studentDirectory().filter((s) =>
          search
            ? foldText(`${s.username} ${s.fullName}`).includes(search)
            : true,
        );
        return { students: rows, total: rows.length };
      }

      if (action === "exams") {
        const search = foldText(body.search || "");
        const level =
          typeof body.level === "string" && LEVELS.includes(body.level)
            ? body.level
            : "";
        const raw = await examsCol
          .find(
            { archived: { $ne: true } },
            {
              projection: {
                _id: 1,
                title: 1,
                level: 1,
                profile: 1,
                topic: 1,
                count: 1,
                createdAt: 1,
              },
            },
          )
          .toArray();
        const rows = raw
          .filter((e) => {
            if (level && e.level !== level) return false;
            if (search) {
              const hay = foldText(`${e.title} ${e.level} ${e.topic}`);
              if (!hay.includes(search)) return false;
            }
            return true;
          })
          .sort(
            (a, b) =>
              new Date(b.createdAt || 0).getTime() -
              new Date(a.createdAt || 0).getTime(),
          )
          .slice(0, 100)
          .map((e) => ({
            id: String(e._id),
            title: e.title || `${e.topic || "Luyện tập"} · ${e.level}`,
            level: e.level || "A1",
            profile: e.profile || "mixed",
            count: e.count || 0,
            createdAt: e.createdAt || null,
          }));
        return { exams: rows, total: rows.length };
      }

      if (action === "list") {
        const query = actor.isAdmin ? {} : { teacherId: actor.id };
        const [allClasses, allAssignments] = await Promise.all([
          classroomsCol.find(query, { projection: { _id: 0 } }).toArray(),
          assignmentsCol.find(query, { projection: { _id: 0 } }).toArray(),
        ]);

        const search = foldText(body.search || "");
        const level =
          typeof body.level === "string" && LEVELS.includes(body.level)
            ? body.level
            : "";
        const stateFilter =
          body.archived === true
            ? "archived"
            : body.archived === false
              ? "active"
              : "all";

        const assignByClass = new Map();
        for (const a of allAssignments) {
          const list = assignByClass.get(a.classId) || [];
          list.push(a);
          assignByClass.set(a.classId, list);
        }

        const mapped = allClasses
          .map((c) => {
            const clsAssignments = (assignByClass.get(c.id) || []).sort(
              (a, b) =>
                new Date(b.createdAt || 0).getTime() -
                new Date(a.createdAt || 0).getTime(),
            );
            const students = (c.studentIds || [])
              .map((sid) => {
                const u = userById.get(sid);
                return u
                  ? {
                      id: u.id,
                      username: u.username,
                      fullName: nameMap.get(u.id) || "",
                    }
                  : null;
              })
              .filter(Boolean);
            return {
              ...c,
              teacherName: nameMap.get(c.teacherId) || c.teacherName || "",
              students,
              studentCount: students.length,
              assignmentCount: clsAssignments.length,
              assignments: clsAssignments,
            };
          })
          .filter((c) => {
            if (stateFilter === "active" && c.archived) return false;
            if (stateFilter === "archived" && !c.archived) return false;
            if (level && c.level !== level) return false;
            if (search) {
              const hay = foldText(
                `${c.name} ${c.level} ${c.description || ""} ${c.teacherName}`,
              );
              if (!hay.includes(search)) return false;
            }
            return true;
          })
          .sort(
            (a, b) =>
              new Date(b.createdAt || 0).getTime() -
              new Date(a.createdAt || 0).getTime(),
          );

        return {
          rows: mapped,
          total: mapped.length,
          summary: {
            totalClasses: allClasses.filter((c) => !c.archived).length,
            totalStudents: new Set(
              allClasses
                .filter((c) => !c.archived)
                .flatMap((c) => c.studentIds || []),
            ).size,
            totalAssignments: allAssignments.length,
          },
        };
      }

      if (action === "detail") {
        const id = typeof body.id === "string" ? body.id.trim() : "";
        const cls = await classroomsCol.findOne(
          { id },
          { projection: { _id: 0 } },
        );
        assertOwnsClass(cls, actor);

        const students = (cls.studentIds || [])
          .map((sid) => {
            const u = userById.get(sid);
            return u
              ? {
                  id: u.id,
                  username: u.username,
                  fullName: nameMap.get(u.id) || "",
                }
              : null;
          })
          .filter(Boolean);

        const assignments = (
          await assignmentsCol
            .find({ classId: cls.id }, { projection: { _id: 0 } })
            .toArray()
        ).sort(
          (a, b) =>
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime(),
        );

        const owners = students.map((s) => ownerOf(s.id));
        const examIds = [
          ...new Set(assignments.map((a) => a.examId).filter(Boolean)),
        ];
        const attemptDocs =
          owners.length && examIds.length
            ? await attemptsCol
                .find(
                  { owner: { $in: owners }, "exam.examId": { $in: examIds } },
                  {
                    projection: {
                      _id: 1,
                      owner: 1,
                      "exam.examId": 1,
                      "result.score": 1,
                      "result.pendingReview": 1,
                      "result.gradedBy": 1,
                      completedAt: 1,
                    },
                  },
                )
                .toArray()
            : [];
        const attemptsByKey = new Map();
        for (const att of attemptDocs) {
          const k = `${att.owner}:${att.exam?.examId || ""}`;
          const list = attemptsByKey.get(k);
          if (list) list.push(att);
          else attemptsByKey.set(k, [att]);
        }
        for (const list of attemptsByKey.values()) {
          list.sort(
            (x, y) =>
              new Date(y.completedAt || 0).getTime() -
              new Date(x.completedAt || 0).getTime(),
          );
        }

        const enrichedAssignments = assignments.map((a) => {
          const submissions = students.map((st) => {
            const ownerKey = ownerOf(st.id);
            const matches =
              attemptsByKey.get(`${ownerKey}:${a.examId || ""}`) || [];
            const bestScore = matches.reduce(
              (best, att) =>
                Number.isFinite(att.result?.score) &&
                (best === null || att.result.score > best)
                  ? att.result.score
                  : best,
              null,
            );
            const latest = matches[0] || null;
            return {
              studentId: st.id,
              username: st.username,
              fullName: st.fullName,
              completed: matches.length > 0,
              attemptCount: matches.length,
              score: bestScore,
              latestAttemptId: latest ? String(latest._id) : null,
              pendingReview: latest?.result?.pendingReview || 0,
              gradedByTeacher: latest?.result?.gradedBy === "teacher",
              submittedAt: latest?.completedAt || null,
            };
          });
          return {
            ...a,
            completedCount: submissions.filter((s) => s.completed).length,
            pendingReviewCount: submissions.filter((s) => s.pendingReview > 0)
              .length,
            totalStudents: students.length,
            submissions,
          };
        });

        return {
          classroom: {
            ...cls,
            teacherName: nameMap.get(cls.teacherId) || cls.teacherName || "",
          },
          students,
          assignments: enrichedAssignments,
        };
      }

      if (action === "create") {
        const name = typeof body.name === "string" ? body.name.trim() : "";
        if (name.length < 2 || name.length > 120) {
          throw fail("Tên lớp học cần từ 2 đến 120 ký tự.");
        }
        const level = validLevel(body.level, "A1");
        const description =
          typeof body.description === "string"
            ? body.description.trim().slice(0, 400)
            : "";
        const studentIds = sanitizeStudentIds(body.studentIds, users);
        const id = randomUUID();
        const ts = new Date(now());
        const doc = {
          _id: id,
          id,
          name,
          level,
          description,
          teacherId: actor.id,
          teacherName: nameMap.get(actor.id) || actor.username || "",
          studentIds,
          leaderboardVisible: body.leaderboardVisible !== false,
          archived: false,
          createdAt: ts,
          updatedAt: ts,
        };
        await classroomsCol.insertOne(doc);
        const { _id, ...classroom } = doc;
        return { saved: true, classroom };
      }

      if (action === "update") {
        const id = typeof body.id === "string" ? body.id.trim() : "";
        const cls = await classroomsCol.findOne(
          { id },
          { projection: { _id: 0 } },
        );
        assertOwnsClass(cls, actor);

        const update = { updatedAt: new Date(now()) };
        if (body.name !== undefined) {
          const name = typeof body.name === "string" ? body.name.trim() : "";
          if (name.length < 2 || name.length > 120) {
            throw fail("Tên lớp học cần từ 2 đến 120 ký tự.");
          }
          update.name = name;
        }
        if (body.level !== undefined) {
          update.level = validLevel(body.level, cls.level);
        }
        if (body.description !== undefined) {
          update.description =
            typeof body.description === "string"
              ? body.description.trim().slice(0, 400)
              : "";
        }
        if (body.studentIds !== undefined) {
          update.studentIds = sanitizeStudentIds(body.studentIds, users);
        }
        if (body.archived !== undefined) {
          update.archived = Boolean(body.archived);
        }
        if (body.leaderboardVisible !== undefined) {
          update.leaderboardVisible = Boolean(body.leaderboardVisible);
        }

        await classroomsCol.updateOne({ id }, { $set: update });
        const updated = await classroomsCol.findOne(
          { id },
          { projection: { _id: 0 } },
        );
        return { saved: true, classroom: updated };
      }

      if (action === "delete") {
        const id = typeof body.id === "string" ? body.id.trim() : "";
        const cls = await classroomsCol.findOne(
          { id },
          { projection: { _id: 0 } },
        );
        assertOwnsClass(cls, actor);
        await Promise.all([
          classroomsCol.deleteOne({ id }),
          assignmentsCol.deleteMany({ classId: id }),
        ]);
        return { deleted: true, name: cls.name };
      }

      if (action === "assign") {
        const classId =
          typeof body.classId === "string" ? body.classId.trim() : "";
        const cls = await classroomsCol.findOne(
          { id: classId },
          { projection: { _id: 0 } },
        );
        assertOwnsClass(cls, actor);

        const examId =
          typeof body.examId === "string" ? body.examId.trim() : "";
        if (!examId) throw fail("Hãy chọn bộ đề bài tập cần giao.");
        const exam = await examsCol.findOne({
          _id: examId,
          archived: { $ne: true },
        });
        if (!exam) throw fail("Không tìm thấy bộ đề đã chọn.", 404);

        const rawTitle =
          typeof body.title === "string" ? body.title.trim() : "";
        const title = (
          rawTitle ||
          exam.title ||
          `${exam.topic || "Bài tập"} · ${exam.level}`
        ).slice(0, 140);
        const instructions =
          typeof body.instructions === "string"
            ? body.instructions.trim().slice(0, 500)
            : "";
        const dueAt = validDateString(body.dueAt);
        const rawTimeLimit = Number(body.timeLimitMinutes ?? 0);
        if (!TIME_LIMITS.includes(rawTimeLimit)) {
          throw fail("Giới hạn thời gian làm bài không hợp lệ.", 400);
        }
        const rawMaxAttempts = Number(body.maxAttempts ?? 0);
        if (
          !Number.isInteger(rawMaxAttempts) ||
          rawMaxAttempts < 0 ||
          rawMaxAttempts > 20
        ) {
          throw fail("Số lượt làm tối đa cần từ 0 đến 20.", 400);
        }

        const id = randomUUID();
        const ts = new Date(now());
        const doc = {
          _id: id,
          id,
          classId: cls.id,
          className: cls.name,
          examId: String(exam._id),
          examTitle: exam.title || title,
          level: exam.level || cls.level,
          questionCount: exam.count || 0,
          title,
          instructions,
          ...(dueAt ? { dueAt } : {}),
          ...(rawTimeLimit > 0 ? { timeLimitMinutes: rawTimeLimit } : {}),
          ...(rawMaxAttempts > 0 ? { maxAttempts: rawMaxAttempts } : {}),
          teacherId: actor.id,
          teacherName: nameMap.get(actor.id) || actor.username || "",
          createdAt: ts,
          updatedAt: ts,
        };
        await assignmentsCol.insertOne(doc);
        const { _id, ...assignment } = doc;
        return {
          saved: true,
          assignment,
          studentIds: cls.studentIds || [],
        };
      }

      if (action === "submission") {
        const classId =
          typeof body.classId === "string" ? body.classId.trim() : "";
        const studentId =
          typeof body.studentId === "string" ? body.studentId.trim() : "";
        const attemptId =
          typeof body.attemptId === "string" ? body.attemptId.trim() : "";
        const cls = await classroomsCol.findOne(
          { id: classId },
          { projection: { _id: 0 } },
        );
        assertOwnsClass(cls, actor);
        if (!(cls.studentIds || []).includes(studentId)) {
          throw fail("Học viên không thuộc lớp học này.", 403);
        }
        const owner = ownerOf(studentId);
        const attempt = await attemptsCol.findOne({ _id: attemptId, owner });
        if (!attempt) throw fail("Không tìm thấy bài nộp của học viên.", 404);
        const studentUser = userById.get(studentId);
        const recRows = await recordingsCol
          .find({ owner, attemptId }, { projection: { questionId: 1 } })
          .toArray();
        return {
          classroom: { id: cls.id, name: cls.name, level: cls.level },
          student: {
            id: studentId,
            username: studentUser?.username || "",
            fullName: nameMap.get(studentId) || "",
          },
          attempt: {
            id: String(attempt._id),
            exam: attempt.exam,
            answers: attempt.answers || [],
            result: attempt.result || {},
            seconds: attempt.seconds || 0,
            completedAt: attempt.completedAt || null,
          },
          recordings: recRows.map((row) => row.questionId),
        };
      }

      if (action === "recording") {
        const classId =
          typeof body.classId === "string" ? body.classId.trim() : "";
        const studentId =
          typeof body.studentId === "string" ? body.studentId.trim() : "";
        const attemptId =
          typeof body.attemptId === "string" ? body.attemptId.trim() : "";
        const questionId = Number(body.questionId);
        if (
          !Number.isInteger(questionId) ||
          questionId < 0 ||
          questionId > 49
        ) {
          throw fail("Mã câu hỏi ghi âm không hợp lệ.", 400);
        }
        const cls = await classroomsCol.findOne(
          { id: classId },
          { projection: { _id: 0 } },
        );
        assertOwnsClass(cls, actor);
        if (!(cls.studentIds || []).includes(studentId)) {
          throw fail("Học viên không thuộc lớp học này.", 403);
        }
        const owner = ownerOf(studentId);
        const recording = await recordingsCol.findOne({
          _id: `${owner}:${attemptId}:${questionId}`,
          owner,
        });
        if (!recording) throw fail("Không tìm thấy bản ghi bài nói.", 404);
        return {
          mime: recording.mime,
          audio: recording.audio,
          transcript: recording.transcript || "",
        };
      }

      if (action === "grade-submission") {
        const classId =
          typeof body.classId === "string" ? body.classId.trim() : "";
        const studentId =
          typeof body.studentId === "string" ? body.studentId.trim() : "";
        const attemptId =
          typeof body.attemptId === "string" ? body.attemptId.trim() : "";
        const rawGrades = Array.isArray(body.grades) ? body.grades : [];
        const teacherNote =
          typeof body.teacherNote === "string"
            ? body.teacherNote.trim().slice(0, 1000)
            : "";
        if (!rawGrades.length && !teacherNote) {
          throw fail("Chưa có điểm hoặc nhận xét nào để lưu.", 400);
        }
        const cls = await classroomsCol.findOne(
          { id: classId },
          { projection: { _id: 0 } },
        );
        assertOwnsClass(cls, actor);
        if (!(cls.studentIds || []).includes(studentId)) {
          throw fail("Học viên không thuộc lớp học này.", 403);
        }
        const owner = ownerOf(studentId);
        const attempt = await attemptsCol.findOne({ _id: attemptId, owner });
        if (!attempt) throw fail("Không tìm thấy bài nộp của học viên.", 404);

        const questions = Array.isArray(attempt.exam?.questions)
          ? attempt.exam.questions
          : [];
        const nextItems = (attempt.result?.items || []).map((item) => ({
          ...item,
        }));
        const ts = new Date(now());
        for (const patch of rawGrades) {
          if (!patch || !Number.isInteger(patch.id)) {
            throw fail("Mục chấm điểm không hợp lệ.", 400);
          }
          const idx = nextItems.findIndex((item) => item.id === patch.id);
          if (idx === -1) throw fail("Không tìm thấy câu hỏi cần chấm.", 400);
          const score = Number(patch.score);
          if (!Number.isFinite(score) || score < 0 || score > 100) {
            throw fail("Điểm cần nằm trong khoảng từ 0 đến 100.", 400);
          }
          const feedback =
            typeof patch.feedback === "string"
              ? patch.feedback.trim().slice(0, 1000)
              : nextItems[idx].feedback;
          nextItems[idx] = {
            ...nextItems[idx],
            score: Math.round(score),
            feedback: feedback || nextItems[idx].feedback,
            needsReview: false,
            gradedBy: "teacher",
            gradedAt: ts,
          };
        }

        const summary = recomputeResultSummary(questions, nextItems);
        const teacherName =
          nameMap.get(actor.id) || actor.username || "Giáo viên";
        const nextResult = {
          ...attempt.result,
          ...summary,
          items: nextItems,
          gradedBy: "teacher",
          teacherName,
          teacherGradedAt: ts,
          ...(teacherNote ? { teacherNote } : {}),
        };
        await attemptsCol.updateOne(
          { _id: attemptId, owner },
          { $set: { result: nextResult } },
        );
        return {
          saved: true,
          studentId,
          attemptId,
          className: cls.name,
          title: attempt.exam?.title || cls.name,
          score: nextResult.score,
          pendingReview: nextResult.pendingReview,
          result: nextResult,
        };
      }

      if (action === "export") {
        const id = typeof body.id === "string" ? body.id.trim() : "";
        const cls = await classroomsCol.findOne(
          { id },
          { projection: { _id: 0 } },
        );
        assertOwnsClass(cls, actor);
        const students = (cls.studentIds || [])
          .map((sid) => {
            const u = userById.get(sid);
            return u
              ? {
                  id: u.id,
                  username: u.username,
                  fullName: nameMap.get(u.id) || "",
                }
              : null;
          })
          .filter(Boolean);
        const assignments = (
          await assignmentsCol
            .find({ classId: cls.id }, { projection: { _id: 0 } })
            .toArray()
        ).sort(
          (a, b) =>
            new Date(a.createdAt || 0).getTime() -
            new Date(b.createdAt || 0).getTime(),
        );
        const owners = students.map((s) => ownerOf(s.id));
        const examIds = [
          ...new Set(assignments.map((a) => a.examId).filter(Boolean)),
        ];
        const attemptDocs =
          owners.length && examIds.length
            ? await attemptsCol
                .find(
                  { owner: { $in: owners }, "exam.examId": { $in: examIds } },
                  {
                    projection: {
                      owner: 1,
                      "exam.examId": 1,
                      "result.score": 1,
                    },
                  },
                )
                .toArray()
            : [];
        const bestByKey = new Map();
        for (const att of attemptDocs) {
          if (!Number.isFinite(att.result?.score)) continue;
          const k = `${att.owner}:${att.exam?.examId || ""}`;
          const prev = bestByKey.get(k);
          if (prev === undefined || att.result.score > prev) {
            bestByKey.set(k, att.result.score);
          }
        }
        const doneKeys = new Set(
          attemptDocs.map((att) => `${att.owner}:${att.exam?.examId || ""}`),
        );
        const header = [
          "STT",
          "Tài khoản",
          "Họ và tên",
          ...assignments.map((a) => `${a.title} (${a.level})`),
          "Số bài đã nộp",
          "Điểm trung bình",
        ];
        const lines = [header.map(csvCell).join(",")];
        students.forEach((st, idx) => {
          const ownerKey = ownerOf(st.id);
          let doneCount = 0;
          const scores = [];
          const cells = assignments.map((a) => {
            const k = `${ownerKey}:${a.examId || ""}`;
            if (!doneKeys.has(k)) return "Chưa nộp";
            doneCount++;
            const score = bestByKey.get(k);
            if (score !== undefined) {
              scores.push(score);
              return `${score}`;
            }
            return "Chờ chấm";
          });
          const avg = scores.length
            ? Math.round(scores.reduce((s, v) => s + v, 0) / scores.length)
            : "";
          lines.push(
            [
              idx + 1,
              st.username,
              st.fullName,
              ...cells,
              `${doneCount}/${assignments.length}`,
              avg,
            ]
              .map(csvCell)
              .join(","),
          );
        });
        const slug = foldText(cls.name || "lop-hoc")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        return {
          csv: "\uFEFF" + lines.join("\r\n"),
          filename: `bang-diem-${slug || "lop-hoc"}.csv`,
        };
      }

      if (action === "report") {
        const id = typeof body.id === "string" ? body.id.trim() : "";
        const cls = await classroomsCol.findOne(
          { id },
          { projection: { _id: 0 } },
        );
        assertOwnsClass(cls, actor);
        const students = (cls.studentIds || [])
          .map((sid) => {
            const u = userById.get(sid);
            return u
              ? {
                  id: u.id,
                  username: u.username,
                  fullName: nameMap.get(u.id) || "",
                }
              : null;
          })
          .filter(Boolean);
        const owners = students.map((s) => ownerOf(s.id));
        const nowMs = now();
        const weekAgo = nowMs - 7 * 86400000;
        const monthAgo = nowMs - 30 * 86400000;
        const attemptDocs = owners.length
          ? await attemptsCol
              .find(
                { owner: { $in: owners } },
                {
                  projection: {
                    owner: 1,
                    "result.score": 1,
                    completedAt: 1,
                  },
                },
              )
              .toArray()
          : [];
        const byStudent = new Map();
        let attempts7d = 0;
        let attempts30d = 0;
        const scores7d = [];
        for (const st of students) {
          byStudent.set(ownerOf(st.id), {
            studentId: st.id,
            name: st.fullName || st.username,
            username: st.username,
            attempts7d: 0,
            attempts30d: 0,
            scores7d: [],
          });
        }
        for (const att of attemptDocs) {
          const entry = byStudent.get(att.owner);
          if (!entry) continue;
          const ts = new Date(att.completedAt || 0).getTime();
          if (ts >= monthAgo) {
            attempts30d += 1;
            entry.attempts30d += 1;
          }
          if (ts >= weekAgo) {
            attempts7d += 1;
            entry.attempts7d += 1;
            if (Number.isFinite(att.result?.score)) {
              scores7d.push(att.result.score);
              entry.scores7d.push(att.result.score);
            }
          }
        }
        const leaderboard = [...byStudent.values()]
          .map((e) => ({
            studentId: e.studentId,
            name: e.name,
            username: e.username,
            attempts7d: e.attempts7d,
            attempts30d: e.attempts30d,
            avgScore7d: e.scores7d.length
              ? Math.round(
                  e.scores7d.reduce((a, b) => a + b, 0) / e.scores7d.length,
                )
              : null,
          }))
          .sort(
            (a, b) =>
              b.attempts7d - a.attempts7d ||
              (b.avgScore7d ?? -1) - (a.avgScore7d ?? -1),
          );
        return {
          classId: cls.id,
          leaderboardVisible: cls.leaderboardVisible !== false,
          active7d: leaderboard.filter((r) => r.attempts7d > 0).length,
          active30d: leaderboard.filter((r) => r.attempts30d > 0).length,
          totalStudents: students.length,
          attempts7d,
          attempts30d,
          avgScore7d: scores7d.length
            ? Math.round(scores7d.reduce((a, b) => a + b, 0) / scores7d.length)
            : null,
          leaderboard,
        };
      }

      if (action === "remove-assignment") {
        const id = typeof body.id === "string" ? body.id.trim() : "";
        const existing = await assignmentsCol.findOne(
          { id },
          { projection: { _id: 0 } },
        );
        if (!existing) throw fail("Không tìm thấy bài giao.", 404);
        const cls = await classroomsCol.findOne(
          { id: existing.classId },
          { projection: { _id: 0 } },
        );
        if (
          !actor.isAdmin &&
          existing.teacherId !== actor.id &&
          cls?.teacherId !== actor.id
        ) {
          throw fail("Bạn không có quyền gỡ bài tập này.", 403);
        }
        await assignmentsCol.deleteOne({ id });
        return { deleted: true, title: existing.title };
      }

      throw fail("Thao tác lớp học không hợp lệ.");
    },

    /**
     * Assignments of running classes with a deadline from `from` to `to`, with
     * the learners of the class and those of them who handed the exam in.
     */
    async dueBetween(from, to) {
      const assignments = await assignmentsCol
        .find({ dueAt: { $gte: from, $lte: to } })
        .toArray();
      if (!assignments.length) return [];
      const classes = await classroomsCol
        .find({
          id: { $in: [...new Set(assignments.map((a) => a.classId))] },
          archived: { $ne: true },
        })
        .toArray();
      const classById = new Map(classes.map((c) => [c.id, c]));
      const studentIds = [...new Set(classes.flatMap((c) => c.studentIds))];
      const attempts = await attemptsCol
        .find(
          {
            owner: { $in: studentIds.map(ownerOf) },
            "exam.examId": { $in: assignments.map((a) => a.examId) },
          },
          { projection: { owner: 1, "exam.examId": 1 } },
        )
        .toArray();
      const done = new Set(attempts.map((a) => `${a.owner} ${a.exam.examId}`));
      return assignments
        .filter((assignment) => classById.has(assignment.classId))
        .map((assignment) => {
          const { studentIds } = classById.get(assignment.classId);
          return {
            assignment,
            studentIds,
            doneIds: studentIds.filter((id) =>
              done.has(`${ownerOf(id)} ${assignment.examId}`),
            ),
          };
        });
    },

    async listForStudent(user) {
      if (!user?.id) throw fail("Hãy đăng nhập để tiếp tục.", 401);
      const classes = await classroomsCol
        .find(
          { studentIds: user.id, archived: { $ne: true } },
          { projection: { _id: 0 } },
        )
        .toArray();

      if (!classes.length) {
        return {
          classes: [],
          assignments: [],
          summary: { total: 0, pending: 0, completed: 0 },
        };
      }

      const classIds = classes.map((c) => c.id);
      const classById = new Map(classes.map((c) => [c.id, c]));
      const [assignments, attemptDocs, nameMap] = await Promise.all([
        assignmentsCol
          .find({ classId: { $in: classIds } }, { projection: { _id: 0 } })
          .toArray(),
        attemptsCol
          .find(
            { owner: ownerOf(user.id) },
            {
              projection: {
                _id: 1,
                "exam.examId": 1,
                "result.score": 1,
                "result.pendingReview": 1,
                "result.gradedBy": 1,
                "result.teacherNote": 1,
                completedAt: 1,
              },
            },
          )
          .toArray(),
        loadNameMap(),
      ]);

      const rows = assignments
        .map((a) => {
          const cls = classById.get(a.classId);
          const matches = attemptDocs
            .filter((att) => att.exam?.examId === a.examId)
            .sort(
              (x, y) =>
                new Date(y.completedAt || 0).getTime() -
                new Date(x.completedAt || 0).getTime(),
            );
          const bestScore = matches.reduce(
            (best, att) =>
              Number.isFinite(att.result?.score) &&
              (best === null || att.result.score > best)
                ? att.result.score
                : best,
            null,
          );
          const latest = matches[0] || null;
          return {
            ...a,
            className: cls?.name || a.className || "",
            classLevel: cls?.level || a.level || "A1",
            teacherName:
              nameMap.get(a.teacherId) ||
              cls?.teacherName ||
              a.teacherName ||
              "",
            completed: matches.length > 0,
            attemptCount: matches.length,
            limitReached: a.maxAttempts > 0 && matches.length >= a.maxAttempts,
            bestScore,
            pendingReview: latest?.result?.pendingReview || 0,
            gradedByTeacher: latest?.result?.gradedBy === "teacher",
            teacherNote: latest?.result?.teacherNote || "",
            lastSubmittedAt: latest?.completedAt || null,
            attemptId: latest?._id || null,
          };
        })
        .sort(
          (a, b) =>
            new Date(b.createdAt || 0).getTime() -
            new Date(a.createdAt || 0).getTime(),
        );

      const weekAgo = now() - 7 * 86400000;
      const peerIds = [
        ...new Set(
          classes
            .filter((c) => c.leaderboardVisible !== false)
            .flatMap((c) => c.studentIds || []),
        ),
      ];
      const peerOwners = peerIds.map((id) => ownerOf(id));
      const peerAttempts = peerOwners.length
        ? await attemptsCol
            .find(
              { owner: { $in: peerOwners } },
              {
                projection: {
                  owner: 1,
                  "result.score": 1,
                  completedAt: 1,
                },
              },
            )
            .toArray()
        : [];
      const peerStats = new Map();
      for (const att of peerAttempts) {
        const ts = new Date(att.completedAt || 0).getTime();
        if (ts < weekAgo) continue;
        const entry = peerStats.get(att.owner) || { attempts: 0, scores: [] };
        entry.attempts += 1;
        if (Number.isFinite(att.result?.score)) {
          entry.scores.push(att.result.score);
        }
        peerStats.set(att.owner, entry);
      }
      const leaderboards = classes
        .filter((c) => c.leaderboardVisible !== false)
        .map((c) => {
          const rows = (c.studentIds || [])
            .map((sid) => {
              const st = peerStats.get(ownerOf(sid)) || {
                attempts: 0,
                scores: [],
              };
              return {
                studentId: sid,
                name: nameMap.get(sid) || sid.slice(0, 8),
                isMe: sid === user.id,
                attempts: st.attempts,
                avgScore: st.scores.length
                  ? Math.round(
                      st.scores.reduce((a, b) => a + b, 0) / st.scores.length,
                    )
                  : null,
              };
            })
            .filter((r) => r.attempts > 0 || r.isMe)
            .sort(
              (a, b) =>
                b.attempts - a.attempts ||
                (b.avgScore ?? -1) - (a.avgScore ?? -1),
            )
            .slice(0, 10);
          return { classId: c.id, className: c.name, rows };
        });

      return {
        classes: classes.map((c) => ({
          id: c.id,
          name: c.name,
          level: c.level,
          teacherName: nameMap.get(c.teacherId) || c.teacherName || "",
          studentCount: (c.studentIds || []).length,
          leaderboardVisible: c.leaderboardVisible !== false,
        })),
        assignments: rows,
        leaderboards,
        summary: {
          total: rows.length,
          pending: rows.filter((r) => !r.completed).length,
          completed: rows.filter((r) => r.completed).length,
        },
      };
    },
  };
}
