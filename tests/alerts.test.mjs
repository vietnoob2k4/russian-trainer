import test from "node:test";
import assert from "node:assert/strict";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createBlogStore } from "../src/lib/server/blog/blog-store.mjs";
import { createFeedbackStore } from "../src/lib/server/blog/feedback-store.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import {
  createAlerts,
  stageOf,
} from "../src/lib/server/notifications/alerts.mjs";
import { createNotificationStore } from "../src/lib/server/notifications/notification-store.mjs";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const DAY = 24 * 60 * 60 * 1000;
// Noon in Vietnam on 10 January 2027.
const START = Date.parse("2027-01-10T05:00:00Z");
const staff = ["BLOG_MODERATE", "FEEDBACK_MANAGE"];

function fixture() {
  const { db, rows } = fakeDatabase();
  let time = START;
  const now = () => time;
  const users = [
    { id: "admin", permissions: staff },
    { id: "retired", permissions: staff, disabled: true },
    ...["teacher", "anna", "boris"].map((id) => ({ id, permissions: [] })),
  ];
  const sent = [];
  const connection = {
    accounts: { listUsers: async () => users },
    admin: createAdminStore(db, now),
    blog: createBlogStore(db),
    feedback: createFeedbackStore(db, now),
    notifications: createNotificationStore(db, now),
  };
  const hub = { send: (id) => sent.push(id) };
  const alerts = createAlerts(connection, hub, now);
  rows.classrooms.push({
    id: "class",
    name: "A1",
    teacherId: "teacher",
    studentIds: ["anna", "boris"],
    archived: false,
  });
  return {
    db,
    rows,
    sent,
    connection,
    run: () => alerts.run(),
    goTo: (days) => (time = START + days * DAY),
    assign: (dueAt, createdAt = new Date(START - DAY)) =>
      rows.class_assignments.push({
        id: "task",
        classId: "class",
        className: "A1",
        examId: "exam",
        title: "Bài 1",
        teacherId: "teacher",
        dueAt,
        createdAt,
      }),
    kinds: (userId) =>
      rows.notifications
        .filter((row) => row.userId === userId)
        .map((row) => row.kind),
  };
}

test("a deadline has one reminder at a time", () => {
  const today = Date.parse("2027-01-10") / DAY;
  for (const [dueAt, stage] of [
    ["2027-01-14", null],
    ["2027-01-13", 3],
    ["2027-01-12", 3],
    ["2027-01-11", 1],
    ["2027-01-10", 1],
    ["2027-01-09", "overdue"],
    ["2027-01-03", "overdue"],
    ["2027-01-02", null],
    ["2027-02-31", null],
    [undefined, null],
  ])
    assert.equal(stageOf(dueAt, today), stage, dueAt);
});

test("learners hear of each stage once, until they hand in", async () => {
  const f = fixture();
  f.assign("2027-01-13");
  await f.run();
  await f.run();
  assert.deepEqual(f.kinds("anna"), ["assignment_due"]);
  assert.deepEqual(f.sent, ["anna", "boris"]);

  // Reading it does not bring it back; the next stage is news again.
  await f.connection.notifications.markRead("anna");
  f.goTo(1);
  await f.run();
  assert.equal(f.sent.length, 2);
  f.goTo(2);
  await f.run();
  assert.equal(f.kinds("anna").length, 2);
  // Boris had not read the first, so the second took its place.
  assert.equal(f.kinds("boris").length, 1);

  // Saved the way a learner saves it, so the class has to find it there.
  await createExamStore(f.db, "app-user:boris").saveAttempt(
    { attemptId: "try", examId: "exam", questions: [], startedAt: START },
    [],
    { score: 90 },
  );
  await f.run();
  assert.deepEqual(f.kinds("boris"), []);

  f.goTo(4);
  await f.run();
  await f.run();
  assert.equal(f.kinds("anna").at(-1), "assignment_overdue");
  assert.deepEqual(f.kinds("boris"), []);
  const [closed, ...others] = f.rows.notifications.filter(
    (row) => row.userId === "teacher",
  );
  assert.equal(others.length, 0);
  assert.equal(closed.kind, "assignment_closed");
  assert.equal(closed.data.done, 1);
  assert.equal(closed.data.total, 2);
});

test("a moved deadline is announced anew, a fresh or archived one is not", async () => {
  const f = fixture();
  f.assign("2027-01-11", new Date(START));
  await f.run();
  assert.deepEqual(f.kinds("anna"), []);
  f.goTo(1);
  await f.run();
  assert.equal(f.sent.length, 2);
  f.rows.class_assignments[0].dueAt = "2027-01-12";
  await f.run();
  assert.equal(f.sent.length, 4);
  f.rows.classrooms[0].archived = true;
  f.goTo(3);
  await f.run();
  assert.equal(f.sent.length, 4);
});

test("staff are reminded daily of what waits, even if one check fails", async () => {
  const f = fixture();
  f.connection.admin.assignmentsDue = async () => {
    throw new Error("offline");
  };
  const old = new Date(START - 4 * DAY);
  f.rows.blog_posts.push(
    { _id: "a", status: "pending", submittedAt: old },
    { _id: "b", status: "published", pendingRevision: { submittedAt: old } },
    { _id: "c", status: "pending", submittedAt: new Date(START) },
  );
  f.rows.feedbacks.push({ _id: "f", status: "new", createdAt: old });
  const alerts = createAlerts(
    f.connection,
    { send: (id) => f.sent.push(id) },
    () => START,
  );
  await alerts.run();
  await alerts.run();
  assert.deepEqual(f.kinds("admin"), ["posts_waiting", "feedback_waiting"]);
  assert.equal(f.rows.notifications[0].data.total, 2);
  assert.deepEqual(f.kinds("retired"), []);
  // Done with the articles: the reminder about them goes away by itself.
  f.rows.blog_posts.length = 0;
  await alerts.run();
  assert.deepEqual(f.kinds("admin"), ["feedback_waiting"]);
});
