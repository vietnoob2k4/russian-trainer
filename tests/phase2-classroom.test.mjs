import { test } from "node:test";
import assert from "node:assert/strict";
import { createClassStore } from "../src/lib/server/classroom/class-store.mjs";
import { ownerOf } from "../src/lib/server/db/owner.mjs";
import { fakeDatabase } from "./helpers/fake-database.mjs";

test("class store supports assignment limits, manual grading, recording access and CSV export", async () => {
  const { db } = fakeDatabase();
  const now = () => Date.parse("2026-12-25T03:00:00Z");
  const classStore = createClassStore(db, now);
  await classStore.initialize();

  const teacher = {
    id: "t1",
    username: "gv_lan",
    isAdmin: false,
    roles: [{ code: "teacher" }],
  };
  const otherTeacher = {
    id: "t2",
    username: "gv_minh",
    isAdmin: false,
    roles: [{ code: "teacher" }],
  };
  const student = {
    id: "s1",
    username: "sv_an",
    isAdmin: false,
    roles: [{ code: "student" }],
  };
  const users = [teacher, otherTeacher, student];

  // Seed one exam in the library.
  await db.collection("exams").insertOne({
    _id: "exam-b1-1",
    title: "Kiểm tra B1",
    level: "B1",
    topic: "Tổng hợp",
    count: 2,
    createdAt: new Date(now()),
  });

  // Create classroom with student s1.
  const { classroom } = await classStore.manage(
    {
      action: "create",
      name: "Lớp B1 Sáng",
      level: "B1",
      studentIds: [student.id],
    },
    teacher,
    users,
  );

  // Reject invalid timeLimitMinutes or maxAttempts.
  await assert.rejects(
    () =>
      classStore.manage(
        {
          action: "assign",
          classId: classroom.id,
          examId: "exam-b1-1",
          timeLimitMinutes: 99,
        },
        teacher,
        users,
      ),
    (err) => err.status === 400,
  );
  await assert.rejects(
    () =>
      classStore.manage(
        {
          action: "assign",
          classId: classroom.id,
          examId: "exam-b1-1",
          maxAttempts: 99,
        },
        teacher,
        users,
      ),
    (err) => err.status === 400,
  );

  // Assign with timeLimitMinutes = 30, maxAttempts = 2.
  const assigned = await classStore.manage(
    {
      action: "assign",
      classId: classroom.id,
      examId: "exam-b1-1",
      title: "Bài kiểm tra giữa kỳ",
      dueAt: "2026-12-30",
      timeLimitMinutes: 30,
      maxAttempts: 2,
    },
    teacher,
    users,
  );
  assert.equal(assigned.assignment.timeLimitMinutes, 30);
  assert.equal(assigned.assignment.maxAttempts, 2);

  // Student submits an attempt with 1 choice (100) + 1 speaking needing review (null).
  const studentOwner = ownerOf(student.id);
  const attemptId = "att-1";
  await db.collection("attempts").insertOne({
    _id: attemptId,
    owner: studentOwner,
    exam: {
      examId: "exam-b1-1",
      title: "Kiểm tra B1",
      level: "B1",
      questions: [
        { id: 0, type: "choice", prompt: "Chọn đáp án đúng" },
        { id: 1, type: "speaking", prompt: "Hãy giới thiệu bản thân" },
      ],
    },
    answers: ["Привет", "Меня зовут Ан"],
    result: {
      score: 100,
      gradedCount: 1,
      pendingReview: 1,
      gradedBy: "local",
      items: [
        { id: 0, score: 100, feedback: "Đúng", correction: "Привет" },
        {
          id: 1,
          score: null,
          needsReview: true,
          feedback: "Chờ chấm",
          correction: "Меня зовут ...",
        },
      ],
    },
    seconds: 120,
    completedAt: new Date(now()),
  });

  // Save a speaking recording belonging to s1.
  await db.collection("recordings").insertOne({
    _id: `${studentOwner}:${attemptId}:1`,
    owner: studentOwner,
    attemptId,
    questionId: 1,
    mime: "audio/webm",
    audio: "YWJjZA==",
    transcript: "Меня зовут Ан",
  });

  // Detail shows pendingReview: 1 and latestAttemptId.
  const detail = await classStore.manage(
    { action: "detail", id: classroom.id },
    teacher,
    users,
  );
  assert.equal(detail.assignments[0].pendingReviewCount, 1);
  assert.equal(detail.assignments[0].submissions[0].latestAttemptId, attemptId);
  assert.equal(detail.assignments[0].submissions[0].pendingReview, 1);

  // Other teacher cannot view submission or recording or export CSV.
  await assert.rejects(
    () =>
      classStore.manage(
        {
          action: "submission",
          classId: classroom.id,
          studentId: student.id,
          attemptId,
        },
        otherTeacher,
        users,
      ),
    (err) => err.status === 403,
  );

  // Owning teacher can view submission and recording.
  const sub = await classStore.manage(
    {
      action: "submission",
      classId: classroom.id,
      studentId: student.id,
      attemptId,
    },
    teacher,
    users,
  );
  assert.deepEqual(sub.recordings, [1]);

  const rec = await classStore.manage(
    {
      action: "recording",
      classId: classroom.id,
      studentId: student.id,
      attemptId,
      questionId: 1,
    },
    teacher,
    users,
  );
  assert.equal(rec.mime, "audio/webm");
  assert.equal(rec.audio, "YWJjZA==");

  // Teacher grades the speaking item as 80 with a note -> total becomes (100+80)/2 = 90.
  const graded = await classStore.manage(
    {
      action: "grade-submission",
      classId: classroom.id,
      studentId: student.id,
      attemptId,
      grades: [{ id: 1, score: 80, feedback: "Phát âm rõ, câu mạch lạc." }],
      teacherNote: "Làm rất tốt phần giới thiệu!",
    },
    teacher,
    users,
  );
  assert.equal(graded.score, 90);
  assert.equal(graded.pendingReview, 0);
  assert.equal(graded.result.gradedBy, "teacher");
  assert.equal(graded.result.teacherNote, "Làm rất tốt phần giới thiệu!");
  assert.equal(graded.result.skillScores.language.score, 100);
  assert.equal(graded.result.skillScores.speaking.score, 80);

  // Student assignment listing reflects teacher grading & attempts remaining.
  const studentView = await classStore.listForStudent(student);
  assert.equal(studentView.assignments[0].gradedByTeacher, true);
  assert.equal(studentView.assignments[0].bestScore, 90);
  assert.equal(studentView.assignments[0].pendingReview, 0);
  assert.equal(
    studentView.assignments[0].teacherNote,
    "Làm rất tốt phần giới thiệu!",
  );
  assert.equal(studentView.assignments[0].limitReached, false);

  // CSV export returns UTF-8 BOM and student score 90.
  const exported = await classStore.manage(
    { action: "export", id: classroom.id },
    teacher,
    users,
  );
  assert.ok(exported.csv.startsWith("\uFEFF"));
  assert.match(exported.filename, /^bang-diem-lop-b1-sang\.csv$/);
  assert.ok(exported.csv.includes("Bài kiểm tra giữa kỳ (B1)"));
  assert.ok(exported.csv.includes("sv_an"));
  assert.ok(exported.csv.includes(",90,1/1,90"));
});
