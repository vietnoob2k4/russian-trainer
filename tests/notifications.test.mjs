import test from "node:test";
import assert from "node:assert/strict";
import service from "../src/lib/server/exam/exam-service.mjs";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createFeedbackStore } from "../src/lib/server/blog/feedback-store.mjs";
import { createNotificationStore } from "../src/lib/server/notifications/notification-store.mjs";
import { createNotifier } from "../src/lib/server/notifications/notifications.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const origin = "http://localhost:4173";
const password = "notification-test-password";

async function fixture(t) {
  const { db, rows, state } = fakeDatabase();
  const accounts = createAccountStore(db);
  const app = createBackend({
    service,
    env: {},
    requireAccounts: true,
    databaseSettings: { username: "db", password: "db-password" },
    connect: async () => ({
      accounts,
      feedback: createFeedbackStore(db),
      notifications: createNotificationStore(db),
      admin: createAdminStore(db),
      store: createExamStore(db),
      forUser: (id) => createExamStore(db, `app-user:${id}`),
      close: async () => {},
    }),
  });
  t.after(() => app.close());
  await accounts.setup({
    teacher: { username: "admin", password },
    student: { username: "anna", password },
  });
  const admin = await accounts.login({ username: "admin", password });
  await accounts.manageRole(
    {
      action: "create",
      code: "blogger",
      name: "Blogger",
      permissions: ["BLOG_VIEW", "BLOG_CREATE", "BLOG_UPDATE"],
    },
    admin,
  );
  for (const [username, role] of [
    ["boris", "student"],
    ["vera", "blogger"],
  ])
    await accounts.manageUser(
      { action: "create", username, password, role, roles: [role] },
      admin,
    );
  const post = async (path, body, cookie = "") => {
    const response = await app.fetch(
      new Request(`${origin}${path}`, {
        method: "POST",
        headers: { origin, "Content-Type": "application/json", cookie },
        body: JSON.stringify(body),
      }),
    );
    return { status: response.status, body: await response.json() };
  };
  const people = {};
  for (const username of ["admin", "anna", "boris", "vera"]) {
    const user = await accounts.login({ username, password });
    const cookie = `russo.account=${await accounts.createSession(user)}`;
    people[username] = {
      user,
      post: (path, body) => post(path, body, cookie),
      act: (action, body = {}) =>
        post("/api/notifications", { action, ...body }, cookie),
      inbox: async () =>
        (await post("/api/notifications", { action: "list" }, cookie)).body,
    };
  }
  return { accounts, db, rows, state, post, ...people };
}

test("feedback notifies staff, and its answer notifies the sender", async (t) => {
  const f = await fixture(t);
  const sent = await f.anna.post("/api/feedback", { message: "Lỗi âm thanh" });
  assert.equal(sent.status, 200);
  const staff = await f.admin.inbox();
  assert.equal(staff.unread, 1);
  assert.equal(staff.rows[0].kind, "feedback_new");
  assert.deepEqual(staff.rows[0].data, { title: "Lỗi âm thanh", by: "anna" });
  assert.equal((await f.anna.inbox()).unread, 0);
  assert.equal((await f.boris.inbox()).unread, 0);

  const update = (body) =>
    f.admin.post("/api/admin/feedback", {
      action: "update",
      id: sent.body.feedback.id,
      ...body,
    });
  assert.equal(
    (await update({ status: "done", adminReply: "Đã sửa" })).status,
    200,
  );
  let inbox = await f.anna.inbox();
  assert.equal(inbox.rows[0].kind, "feedback_reply");
  assert.equal(inbox.rows[0].data.text, "Đã sửa");
  // Reopening says nothing; closing again replaces the unread notification.
  await update({ status: "new" });
  await update({ status: "done" });
  inbox = await f.anna.inbox();
  assert.deepEqual(
    inbox.rows.map((row) => row.kind),
    ["feedback_done"],
  );
  assert.equal(inbox.unread, 1);
});

test("articles notify moderators and then their author", async (t) => {
  const f = await fixture(t);
  const section = { heading: "Mục", paragraphs: ["Nội dung của bài viết."] };
  const created = await f.vera.post("/api/admin/blog", {
    action: "create",
    titleVi: "Cách một",
    titleRu: "Именительный падеж",
    excerptVi: "Tóm tắt bài viết",
    excerptRu: "Краткое описание",
    category: "grammar",
    level: "A1",
    sectionsVi: [section],
    sectionsRu: [section],
    status: "pending",
  });
  assert.equal(created.status, 200, created.body.error);
  const { post } = created.body;
  const queue = await f.admin.inbox();
  assert.equal(queue.rows[0].kind, "post_submitted");
  assert.equal(queue.rows[0].data.by, "vera");
  assert.equal(queue.rows[0].data.slug, post.slug);

  const rejected = await f.admin.post("/api/admin/blog", {
    action: "reject",
    id: post.slug,
    reason: "Cần thêm ví dụ minh họa",
  });
  assert.equal(rejected.status, 200, rejected.body.error);
  const inbox = await f.vera.inbox();
  assert.equal(inbox.rows[0].kind, "post_reject");
  assert.equal(inbox.rows[0].data.text, "Cần thêm ví dụ minh họa");
  assert.equal((await f.admin.inbox()).unread, 1);
});

test("only admins announce, to every other active account", async (t) => {
  const f = await fixture(t);
  const boss = f.admin;
  const message = { title: "Bảo trì", text: "Tối nay lúc 22h" };
  assert.equal((await f.anna.act("announce", message)).status, 403);
  assert.equal((await boss.act("announce", { title: "  " })).status, 400);
  assert.equal(
    (await boss.act("announce", { ...message, text: "x".repeat(1001) })).status,
    400,
  );
  await f.accounts.manageUser(
    {
      action: "update",
      id: f.boris.user.id,
      roles: ["student"],
      disabled: true,
    },
    boss.user,
  );
  const sent = await boss.act("announce", message);
  assert.deepEqual(sent.body, { recipients: 2 });
  assert.equal((await f.anna.inbox()).rows[0].data.title, "Bảo trì");
  assert.equal((await boss.inbox()).unread, 0);
  assert.ok(!f.rows.notifications.some((r) => r.userId === f.boris.user.id));
  for (let i = 0; i < 4; i++) await boss.act("announce", message);
  assert.equal((await boss.act("announce", message)).status, 429);
});

test("people read and page through their own notifications only", async (t) => {
  const f = await fixture(t);
  const store = createNotificationStore(f.db);
  for (let i = 0; i < 25; i++)
    await store.add([f.anna.user.id, f.boris.user.id], {
      kind: "announcement",
      data: { title: `Tin ${i}` },
    });
  const first = await f.anna.inbox();
  assert.equal(first.rows.length, 20);
  assert.equal(first.rows[0].data.title, "Tin 24");
  assert.equal(first.unread, 25);
  const rest = (await f.anna.act("list", { before: first.rows.at(-1).id }))
    .body;
  assert.equal(rest.rows.length, 5);
  assert.equal(rest.hasMore, false);

  await f.boris.act("read", { id: first.rows[0].id });
  assert.equal((await f.anna.inbox()).unread, 25);
  await f.anna.act("read", { id: first.rows[0].id });
  assert.equal((await f.anna.inbox()).unread, 24);
  await f.anna.act("read");
  assert.equal((await f.anna.inbox()).unread, 0);
  assert.equal((await f.boris.inbox()).unread, 25);

  assert.equal((await f.post("/api/notifications", {})).status, 401);
  assert.equal((await f.anna.act("read", { id: { $ne: 1 } })).status, 400);
  assert.equal((await f.anna.act("list", { before: "A:b" })).status, 400);
  assert.equal((await f.anna.act("unknown")).status, 404);
});

test("a failed notification does not fail the action behind it", async (t) => {
  const f = await fixture(t);
  f.state.failWritesTo = "notifications";
  const sent = await f.anna.post("/api/feedback", { message: "Vẫn được lưu" });
  assert.equal(sent.status, 200);
  assert.equal(f.rows.feedbacks.length, 1);
  await createNotifier(undefined, null).feedbackSubmitted({ message: "x" });
});

test("giving an assignment tells the learners of the class", async (t) => {
  const f = await fixture(t);
  f.rows.exams.push({ _id: "exam", title: "Đề A1", level: "A1", count: 10 });
  const classes = (body) => f.admin.post("/api/admin/classes", body);
  const { classroom } = (
    await classes({
      action: "create",
      name: "Lớp A1",
      studentIds: [f.anna.user.id],
    })
  ).body;
  const given = await classes({
    action: "assign",
    classId: classroom.id,
    examId: "exam",
    dueAt: "2099-01-15",
  });
  assert.equal(given.status, 200, given.body.error);
  const [row] = (await f.anna.inbox()).rows;
  assert.equal(row.kind, "assignment_new");
  assert.deepEqual(row.data, {
    title: "Đề A1",
    className: "Lớp A1",
    dueAt: "2099-01-15",
    by: "admin",
  });
  assert.equal((await f.boris.inbox()).rows.length, 0);

  await f.anna.act("read", { id: row.id });
  const unread = await f.anna.act("list", { unreadOnly: true });
  assert.deepEqual(unread.body.rows, []);
});
