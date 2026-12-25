import { test } from "node:test";
import assert from "node:assert/strict";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import { allPermissions } from "../src/lib/shared/permissions.js";
import service from "../src/lib/server/exam/exam-service.mjs";
import { ownerOf } from "../src/lib/server/db/owner.mjs";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const credentials = {
  teacher: { username: "admin", password: "admin-test-password" },
  student: { username: "learner", password: "learner-test-password" },
};
function request(section, body = {}, cookie, origin = "http://localhost:4173") {
  return new Request(`http://localhost:4173${section}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      origin,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}
async function fixture(t) {
  const { db, rows, state } = fakeDatabase();
  const accounts = createAccountStore(db);
  const connection = {
    accounts,
    admin: createAdminStore(db),
    store: createExamStore(db),
    forUser: (id) => createExamStore(db, `app-user:${id}`),
    close: async () => {},
  };
  const app = createBackend({
    service,
    requireAccounts: true,
    env: { OPENAI_API_KEY: "never-expose-this-secret" },
    databaseSettings: { username: "db", password: "private-db-password" },
    connect: async () => connection,
  });
  t.after(() => app.close());
  await accounts.setup(credentials);
  const admin = await accounts.login(credentials.teacher),
    learner = await accounts.login(credentials.student);
  rows.accounts[0].roles = [
    {
      code: "operator",
      name: "Operator",
      permissions: allPermissions,
      active: true,
    },
  ];
  await accounts.manageUser(
    {
      action: "create",
      username: "operator",
      password: "operator-password",
      roles: ["operator"],
    },
    admin,
  );
  const operator = await accounts.login({
    username: "operator",
    password: "operator-password",
  });
  const adminCookie = `russo.account=${await accounts.createSession(admin)}`,
    opCookie = `russo.account=${await accounts.createSession(operator)}`,
    learnerCookie = `russo.account=${await accounts.createSession(learner)}`;
  const call = (section, body = {}, cookie = adminCookie) =>
    app.fetch(request(`/api/admin/${section}`, body, cookie));
  return {
    app,
    call,
    accounts,
    connection,
    rows,
    state,
    admin,
    learner,
    adminCookie,
    opCookie,
    learnerCookie,
  };
}

test("admin endpoints reject learners and ordinary teachers; no hashes or secrets are returned", async (t) => {
  const f = await fixture(t);
  for (const section of [
    "overview",
    "users",
    "exams",
    "questions",
    "attempts",
    "settings",
  ]) {
    assert.equal(
      (await f.app.fetch(request(`/api/admin/${section}`))).status,
      401,
    );
    assert.equal((await f.call(section, {}, f.learnerCookie)).status, 403);
  }
  const create = await f.call("users", {
    action: "create",
    username: "author",
    password: "author-password",
    role: "teacher",
    isAdmin: true,
  });
  assert.equal(create.status, 200);
  const teacher = await f.accounts.login({
    username: "author",
    password: "author-password",
  });
  assert.equal(teacher.isAdmin, false);
  const teacherCookie = `russo.account=${await f.accounts.createSession(teacher)}`;
  assert.equal((await f.call("overview", {}, teacherCookie)).status, 403);
  assert.equal(
    (await f.app.fetch(request("/api/exams/seed", {}, teacherCookie))).status,
    200,
  );
  const serialized =
    JSON.stringify(await (await f.call("users")).json()) +
    JSON.stringify(await (await f.call("settings", {}, f.opCookie)).json());
  for (const secret of [
    "passwordHash",
    "salt",
    "sessionVersion",
    "never-expose-this-secret",
    "private-db-password",
  ])
    assert.ok(!serialized.includes(secret));
  assert.equal(
    (
      await f.app.fetch(
        request(
          "/api/admin/users",
          {},
          f.adminCookie,
          "https://outside.example",
        ),
      )
    ).status,
    403,
  );
});

test("accounts can be created concurrently; locking, role changes and password resets revoke sessions", async (t) => {
  const f = await fixture(t);
  const outcomes = await Promise.all(
    Array.from({ length: 4 }, (_, i) =>
      f.call("users", {
        action: "create",
        username: `student${i}`,
        password: "student-password",
        role: "student",
      }),
    ),
  );
  assert.ok(outcomes.every((r) => r.status === 200));
  assert.equal((await f.accounts.listUsers()).length, 7);
  assert.equal(
    (
      await f.call("users", {
        action: "create",
        username: "student0",
        password: "student-password",
        role: "student",
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await f.call("users", {
        action: "update",
        id: f.admin.id,
        role: "student",
        disabled: false,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await f.call("users", {
        action: "update",
        id: f.admin.id,
        role: "admin",
        disabled: true,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await f.call("users", {
        action: "update",
        id: f.learner.id,
        role: "student",
        disabled: true,
      })
    ).status,
    200,
  );
  assert.equal(await f.accounts.getUser(f.learnerCookie.split("=")[1]), null);
  await assert.rejects(f.accounts.login(credentials.student), { status: 401 });
  assert.equal(
    (
      await f.call("users", {
        action: "update",
        id: f.learner.id,
        role: "student",
        disabled: false,
      })
    ).status,
    200,
  );
  assert.equal(await f.accounts.getUser(f.learnerCookie.split("=")[1]), null);
  const learner = await f.accounts.login(credentials.student);
  const oldSession = await f.accounts.createSession(learner);
  assert.equal(
    (
      await f.call("users", {
        action: "password",
        id: learner.id,
        password: "replacement-password",
      })
    ).status,
    200,
  );
  assert.equal(await f.accounts.getUser(oldSession), null);
  await assert.rejects(f.accounts.createSession(learner), { status: 401 });
  await assert.rejects(f.accounts.login(credentials.student), { status: 401 });
  assert.equal(
    (
      await f.accounts.login({
        username: "learner",
        password: "replacement-password",
      })
    ).id,
    learner.id,
  );
  const token = await f.accounts.createSession(
    await f.accounts.login({
      username: "learner",
      password: "replacement-password",
    }),
  );
  assert.equal(
    (
      await f.call("users", {
        action: "update",
        id: learner.id,
        role: "teacher",
        disabled: false,
      })
    ).status,
    200,
  );
  assert.equal(await f.accounts.getUser(token), null);
  assert.equal(
    (
      await f.accounts.login({
        username: "learner",
        password: "replacement-password",
      })
    ).role,
    "teacher",
  );
});

test("archiving hides saved and random exams, preserves attempts, and supports restoring and preview", async (t) => {
  const f = await fixture(t);
  // Admin cannot access study/exam endpoints (403 ADMIN_NO_STUDY).
  assert.equal(
    (await f.app.fetch(request("/api/exams/seed", {}, f.adminCookie))).status,
    403,
  );
  assert.equal(
    (await f.app.fetch(request("/api/exam", {}, f.adminCookie))).status,
    403,
  );
  // Non-admin operator/teacher seeds exams and inspects exam/attempt sections.
  assert.equal(
    (await f.app.fetch(request("/api/exams/seed", {}, f.opCookie))).status,
    200,
  );
  const exams = (await (await f.call("exams", {}, f.opCookie)).json()).rows;
  const target = exams.find((e) => e.level === "A1");
  const config = {
    level: "A1",
    topic: "Tổng hợp",
    count: 30,
    mode: "ai",
    hints: false,
    examId: target.id,
  };
  const exam = await (
    await f.app.fetch(request("/api/exam", config, f.learnerCookie))
  ).json();
  assert.equal(
    (
      await f.app.fetch(
        request(
          "/api/grade",
          {
            token: exam.token,
            answers: exam.questions.map((q) => q.options[0]),
          },
          f.learnerCookie,
        ),
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await f.call(
        "exams",
        {
          action: "update",
          id: target.id,
          title: "Đề kiểm tra [A1]",
          archived: true,
        },
        f.opCookie,
      )
    ).status,
    200,
  );
  assert.equal((await f.connection.store.listExams()).exams.length, 5);
  await assert.rejects(
    f.connection.store.getExam({ ...config }, () => {
      throw Error("must not generate");
    }),
    { status: 404 },
  );
  await assert.rejects(
    f.connection.store.getRandomExam({
      level: "A1",
      topic: "Tổng hợp",
      count: 30,
    }),
    { status: 422 },
  );
  const filtered = await (
    await f.call("exams", { state: "archived", search: "[A1]" }, f.opCookie)
  ).json();
  assert.equal(filtered.total, 1);
  const preview = await (
    await f.call("exams", { action: "detail", id: target.id }, f.opCookie)
  ).json();
  assert.equal(preview.exam.questions.length, 50);
  assert.ok(preview.exam.questions.every((q) => q.answer));
  const attempts = await (
    await f.call("attempts", { userId: f.learner.id }, f.opCookie)
  ).json();
  assert.equal(attempts.total, 1);
  assert.equal(attempts.rows[0].username, "learner");
  const detail = await (
    await f.call(
      "attempts",
      { action: "detail", id: attempts.rows[0].id },
      f.opCookie,
    )
  ).json();
  assert.equal(detail.record.answers.length, 50);
  assert.equal(
    (
      await (
        await f.call("attempts", { userId: f.admin.id }, f.opCookie)
      ).json()
    ).total,
    0,
  );
  const questions = await (
    await f.call("questions", { type: "choice", search: "___" }, f.opCookie)
  ).json();
  assert.ok(questions.total > 0);
  assert.ok(questions.rows.every((q) => q.type === "choice"));
  const stats = await (await f.call("overview")).json();
  assert.equal(stats.archivedCount, 1);
  assert.equal(stats.examCount, 5);
  assert.equal(stats.attemptCount, 1);
  assert.ok(stats.kpis);
  assert.ok(Array.isArray(stats.growthSeries));
  assert.equal(
    (
      await f.call(
        "exams",
        {
          action: "update",
          id: target.id,
          archived: false,
        },
        f.opCookie,
      )
    ).status,
    200,
  );
  assert.equal((await f.connection.store.listExams()).exams.length, 6);
});

test("legacy teacher remains admin, invalid filters are rejected, failures are sanitized", async (t) => {
  const f = await fixture(t);
  delete f.rows.accounts[0].users[0].admin;
  for (const user of f.rows.accounts[0].users) {
    if (user.username !== "operator") delete user.roles;
  }
  delete f.rows.accounts[0].revision;
  assert.equal((await f.accounts.login(credentials.teacher)).isAdmin, true);
  assert.equal(
    (
      await f.call("users", {
        action: "create",
        username: "legacy-new",
        password: "new-password",
        role: "student",
      })
    ).status,
    200,
  );
  for (const [section, body] of [
    ["questions", { type: "invalid" }],
    ["exams", { offset: -1 }],
    ["exams", { search: {} }],
    ["exams", { state: "invalid" }],
    ["exams", { action: "update", id: "missing", archived: false }],
  ])
    assert.ok((await f.call(section, body, f.opCookie)).status >= 400);
  f.state.failWritesTo = "exams";
  const response = await f.call(
    "exams",
    {
      action: "update",
      id: "missing",
      title: "title",
    },
    f.opCookie,
  );
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes("write failed"));
});

test("admin overview exports UTF-8 BOM CSV with formula escaping and usersList supports filters", async (t) => {
  const f = await fixture(t);
  const created = await f.call("users", {
    action: "create",
    username: "filteruser",
    password: "password123",
    role: "student",
  });
  assert.equal(created.status, 200);
  const createdBody = await created.json();
  f.rows.user_profiles.push({
    userId: createdBody.user.id,
    fullName: "=cmd|' /C calc'!A0",
    email: "filter@example.com",
    avatarColor: "forest",
  });

  const accentUser = await f.call("users", {
    action: "create",
    username: "hoangnguyen",
    password: "password123",
    role: "student",
  });
  assert.equal(accentUser.status, 200);
  const accentBody = await accentUser.json();
  f.rows.user_profiles.push({
    userId: accentBody.user.id,
    fullName: "Nguyễn Hoàng Anh",
    email: "hoang@example.com",
    targetLevel: "B1",
    avatarColor: "indigo",
  });

  const usersRes = await (
    await f.call("users", { search: "filter@example.com", status: "active" })
  ).json();
  assert.equal(usersRes.total, 1);
  assert.equal(usersRes.rows[0].username, "filteruser");
  assert.ok(Array.isArray(usersRes.assignableRoles));
  assert.equal(typeof usersRes.tabCounts?.all, "number");
  assert.equal(typeof usersRes.tabCounts?.staff, "number");
  assert.equal(typeof usersRes.tabCounts?.student, "number");

  const accentRes = await (
    await f.call("users", { search: "nguyen hoang anh", tab: "student" })
  ).json();
  assert.equal(accentRes.total, 1);
  assert.equal(accentRes.rows[0].username, "hoangnguyen");

  const staffSortedRes = await (
    await f.call("users", { tab: "staff", sort: "USERNAME_ASC" })
  ).json();
  assert.ok(staffSortedRes.total >= 2);
  assert.equal(staffSortedRes.rows[0].username, "admin");
  assert.equal(staffSortedRes.rows[1].username, "operator");

  const usersExportRes = await f.call("users", {
    action: "export",
    search: "filter@example.com",
  });
  assert.equal(usersExportRes.status, 200);
  const usersExported = await usersExportRes.json();
  assert.ok(usersExported.csv.startsWith("\uFEFF"));
  assert.ok(usersExported.csv.includes("'=cmd|' /C calc'!A0"));
  assert.match(usersExported.filename, /^russo-users-/);

  const exportRes = await f.call("overview", {
    action: "export",
    range: "7d",
    timezone: "Asia/Ho_Chi_Minh",
  });
  assert.equal(exportRes.status, 200);
  const exported = await exportRes.json();
  assert.ok(exported.csv.startsWith("\uFEFF"));
  assert.ok(exported.csv.includes("Asia/Ho_Chi_Minh"));
  assert.match(exported.filename, /^russo-admin-report-/);
});

test("admin can create, search, update, export and delete exercises and questions while staying blocked from study", async (t) => {
  const f = await fixture(t);

  // Admin creates a manual exercise with two questions
  const createdExam = await f.call("exams", {
    action: "create",
    title: "Bài tập biến cách danh từ A2",
    topic: "Danh từ & biến cách",
    level: "A2",
    questions: [
      {
        type: "choice",
        prompt: "Я читаю интересную ___.",
        options: ["книга", "книгу", "книги", "книге"],
        answer: "книгу",
        explanation: "Cách 4 tân ngữ trực tiếp giống cái: книгу.",
      },
      {
        type: "translation",
        prompt: "Tôi sống ở Matxcơva.",
        answer: "Я живу в Москве.",
      },
    ],
  });
  assert.equal(createdExam.status, 200);
  const createdBody = await createdExam.json();
  assert.equal(createdBody.exam.count, 2);
  assert.equal(createdBody.exam.origin, "admin");

  // Accent-insensitive search + summary/tabCounts
  const listRes = await (
    await f.call("exams", {
      search: "bien cach danh tu",
      origin: "admin",
      sort: "LEVEL_ASC",
    })
  ).json();
  assert.equal(listRes.total, 1);
  assert.equal(listRes.tabCounts.active, 1);

  // Add a question to exam & inspect detail
  const addQ = await f.call("exams", {
    action: "update",
    id: createdBody.exam.id,
    addQuestion: {
      type: "short",
      prompt: "Điền dạng số nhiều của 'дом'",
      answer: "дома",
    },
  });
  assert.equal(addQ.status, 200);

  const detail = await (
    await f.call("exams", { action: "detail", id: createdBody.exam.id })
  ).json();
  assert.equal(detail.exam.count, 3);
  assert.equal(detail.exam.questions.length, 3);

  // Export CSV
  const examCsv = await (
    await f.call("exams", { action: "export", level: "A2" })
  ).json();
  assert.ok(examCsv.csv.startsWith("\uFEFF"));
  assert.match(examCsv.filename, /^russo-exams-/);

  // Admin creates standalone question & searches dynamically in question bank
  const createdQ = await f.call("questions", {
    action: "create",
    type: "choice",
    prompt: "Từ nào nghĩa là buổi sáng?",
    options: ["утро", "вечер"],
    answer: "утро",
  });
  assert.equal(createdQ.status, 200);

  const qSearch = await (
    await f.call("questions", { search: "buoi sang", type: "choice" })
  ).json();
  assert.equal(qSearch.total, 1);
  assert.equal(qSearch.rows[0].answer, "утро");
  assert.ok(qSearch.typeCounts.choice >= 2);

  const qCsv = await (
    await f.call("questions", { action: "export", type: "choice" })
  ).json();
  assert.ok(qCsv.csv.startsWith("\uFEFF"));
  assert.match(qCsv.filename, /^russo-questions-/);

  // Deleting an exam removes it cleanly; deleting standalone question works
  assert.equal(
    (
      await f.call("questions", {
        action: "delete",
        id: qSearch.rows[0].id,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await f.call("exams", {
        action: "delete",
        id: createdBody.exam.id,
      })
    ).status,
    200,
  );
});

test("modules, operations, dynamic menu, and user-role assignments work cohesively", async (t) => {
  const f = await fixture(t);

  // Seeded default modules & operations appear in dynamic menu
  const menuRes = await (await f.call("menu", {})).json();
  assert.ok(menuRes.modules.length >= 5);
  assert.ok(
    menuRes.modules.some((m) =>
      (m.operations || []).some((o) => o.url === "/admin/roles"),
    ),
  );
  assert.ok(
    menuRes.modules.some((m) =>
      (m.operations || []).some((o) => o.url === "/admin/feedback"),
    ),
  );

  // Create custom module + child operation, toggle visibility, and verify dynamic menu updates
  const modCreated = await f.call("modules", {
    action: "create",
    code: "AUDIT_MOD",
    name: "Nhật ký kiểm tra",
    icon: "sliders",
    order: 20,
    link: "/admin",
  });
  assert.equal(modCreated.status, 200);
  const modId = (await modCreated.json()).module.id;

  const opCreated = await f.call("operations", {
    action: "create",
    moduleId: modId,
    code: "AUDIT_OP",
    name: "Xem nhật ký",
    url: "/admin",
    permissionCode: "OVERVIEW_VIEW",
    order: 1,
  });
  assert.equal(opCreated.status, 200);
  const opId = (await opCreated.json()).operation.id;

  const menuAfterCreate = await (await f.call("menu", {})).json();
  assert.ok(menuAfterCreate.modules.some((m) => m.code === "AUDIT_MOD"));

  // Toggle module hidden -> disappears from dynamic menu
  assert.equal(
    (await f.call("modules", { action: "toggle", id: modId })).status,
    200,
  );
  const menuAfterHide = await (await f.call("menu", {})).json();
  assert.ok(!menuAfterHide.modules.some((m) => m.code === "AUDIT_MOD"));

  // Cannot delete non-empty module; deleting operation first lets module delete cleanly
  assert.equal(
    (await f.call("modules", { action: "delete", id: modId })).status,
    409,
  );
  assert.equal(
    (await f.call("operations", { action: "delete", id: opId })).status,
    200,
  );
  assert.equal(
    (await f.call("modules", { action: "delete", id: modId })).status,
    200,
  );

  // Role list includes userCount; user-role assignment adds/removes learner cleanly
  const rolesRes = await (await f.call("roles", { action: "list" })).json();
  const teacherRole = rolesRes.roles.find((r) => r.code === "teacher");
  assert.ok(typeof teacherRole.userCount === "number");

  const assignRes = await f.call("roles", {
    action: "assign",
    code: "teacher",
    userId: f.learner.id,
    mode: "add",
  });
  assert.equal(assignRes.status, 200);

  const roleUsers = await (
    await f.call("roles", { action: "users", code: "teacher" })
  ).json();
  assert.ok(roleUsers.assignedUsers.some((u) => u.id === f.learner.id));

  const removeRes = await f.call("roles", {
    action: "assign",
    code: "teacher",
    userId: f.learner.id,
    mode: "remove",
  });
  assert.equal(removeRes.status, 200);

  // Admin lists feedback with accent-insensitive dynamic search & tabCounts, updates status, and exports CSV
  f.rows.feedbacks.push({
    id: "fb-1",
    category: "lesson",
    message: "Cần thêm ví dụ phần biến cách",
    contact: "reader@example.com",
    page: "/blog/test",
    status: "new",
    createdAt: new Date(),
  });
  const fbRes = await (
    await f.call("feedback", { search: "bien cach", state: "new" })
  ).json();
  assert.equal(fbRes.total, 1);
  assert.equal(fbRes.tabCounts.new, 1);

  const fbExport = await (
    await f.call("feedback", { action: "export" })
  ).json();
  assert.ok(fbExport.csv.startsWith("\uFEFF"));
  assert.match(fbExport.filename, /^russo-feedback-/);

  // Student, teacher, and blogger all receive the /feedback menu item; admin sees /admin/feedback instead
  f.rows.accounts[0].roles.push({
    code: "blogger",
    name: "Blogger",
    permissions: ["BLOG_VIEW", "CHAT_USE"],
    active: true,
  });
  await f.accounts.manageUser(
    {
      action: "create",
      username: "fb_blogger",
      password: "password123",
      roles: ["blogger"],
    },
    f.admin,
  );
  const bloggerCookie = `russo.account=${await f.accounts.createSession(
    await f.accounts.login({ username: "fb_blogger", password: "password123" }),
  )}`;
  await f.accounts.manageUser(
    {
      action: "create",
      username: "fb_teacher",
      password: "password123",
      roles: ["teacher"],
    },
    f.admin,
  );
  const teacherCookie = `russo.account=${await f.accounts.createSession(
    await f.accounts.login({ username: "fb_teacher", password: "password123" }),
  )}`;
  await f.accounts.manageUser(
    {
      action: "create",
      username: "fb_student",
      password: "password123",
      roles: ["student"],
    },
    f.admin,
  );
  const studentCookie = `russo.account=${await f.accounts.createSession(
    await f.accounts.login({ username: "fb_student", password: "password123" }),
  )}`;

  for (const cookie of [bloggerCookie, teacherCookie, studentCookie]) {
    const res = await (
      await f.app.fetch(request("/api/menu", { action: "list" }, cookie))
    ).json();
    const urls = (res.modules || []).flatMap((m) =>
      (m.operations || []).map((o) => o.url),
    );
    assert.ok(urls.includes("/feedback"), "Expected /feedback in menu");
  }
  const adminMenuUrls = (
    await (await f.call("menu", {})).json()
  ).modules.flatMap((m) => (m.operations || []).map((o) => o.url));
  assert.ok(!adminMenuUrls.includes("/feedback"));
  assert.ok(adminMenuUrls.includes("/admin/feedback"));
  assert.ok(adminMenuUrls.includes("/messages"));
  assert.ok(adminMenuUrls.includes("/admin/classes"));

  // Teacher role: manages classes & assigns exercises, sees /admin/classes in menu, never sees /admin/users or /admin/roles
  const teacherMenuUrls = (
    await (
      await f.app.fetch(request("/api/menu", { action: "list" }, teacherCookie))
    ).json()
  ).modules.flatMap((m) => (m.operations || []).map((o) => o.url));
  assert.ok(teacherMenuUrls.includes("/admin/classes"));
  assert.ok(!teacherMenuUrls.includes("/admin/users"));
  assert.ok(!teacherMenuUrls.includes("/admin/roles"));

  // Seed a stored exam so teacher can assign it to a class
  f.rows.exams.push({
    _id: "exam-cls-1",
    version: 1,
    title: "Bài tập Cách 2 · A1",
    level: "A1",
    profile: "grammar",
    count: 10,
    archived: false,
    createdAt: new Date(),
  });

  const stDir = await (
    await f.call("classes", { action: "students" }, teacherCookie)
  ).json();
  const targetStudent = stDir.students.find((s) => s.username === "fb_student");
  assert.ok(targetStudent);

  const createdClass = await (
    await f.call(
      "classes",
      {
        action: "create",
        name: "Lớp Tiếng Nga A1",
        level: "A1",
        studentIds: [targetStudent.id],
      },
      teacherCookie,
    )
  ).json();
  assert.equal(createdClass.saved, true);

  const assigned = await (
    await f.call(
      "classes",
      {
        action: "assign",
        classId: createdClass.classroom.id,
        examId: "exam-cls-1",
        title: "Bài tập tuần 1",
        dueAt: "2027-01-15",
      },
      teacherCookie,
    )
  ).json();
  assert.equal(assigned.saved, true);

  const studentAssignments = await (
    await f.app.fetch(
      new Request("http://localhost:4173/api/assignments", {
        method: "GET",
        headers: { cookie: studentCookie },
      }),
    )
  ).json();
  assert.equal(studentAssignments.summary.total, 1);
  assert.equal(studentAssignments.assignments[0].title, "Bài tập tuần 1");
  assert.equal(studentAssignments.assignments[0].completed, false);

  // Student submits attempt -> teacher detail marks completed with score
  f.rows.attempts.push({
    _id: "att-cls-1",
    owner: ownerOf(targetStudent.id),
    exam: { examId: "exam-cls-1" },
    result: { score: 90 },
    completedAt: new Date(),
  });
  const classDetail = await (
    await f.call(
      "classes",
      { action: "detail", id: createdClass.classroom.id },
      teacherCookie,
    )
  ).json();
  assert.equal(classDetail.assignments[0].completedCount, 1);
  assert.equal(classDetail.assignments[0].submissions[0].score, 90);
});

test("admin overview returns rich breakdowns for CEFR, score bands, skills, activity, roles, blog and feedback", async (t) => {
  const f = await fixture(t);

  f.rows.questions.push(
    { _id: "q-1", content: { type: "reading_choice" } },
    { _id: "q-2", content: { type: "listening_choice" } },
    { _id: "q-3", content: { type: "writing" } },
  );
  f.rows.exams.push(
    {
      _id: "ex-a1",
      version: 1,
      level: "A1",
      origin: "sample",
      archived: false,
    },
    { _id: "ex-b1", version: 1, level: "B1", origin: "ai", archived: false },
  );
  f.rows.attempts.push(
    {
      _id: "att-1",
      owner: ownerOf(f.learner.id),
      exam: { level: "A1", sessionMode: "practice" },
      result: { score: 92 },
      completedAt: new Date(),
    },
    {
      _id: "att-2",
      owner: ownerOf(f.learner.id),
      exam: { level: "B1", sessionMode: "exam" },
      result: { score: 65 },
      completedAt: new Date(),
    },
    {
      _id: "att-3",
      owner: ownerOf(f.learner.id),
      exam: { level: "B1", sessionMode: "practice" },
      result: { score: null },
      completedAt: new Date(),
    },
  );
  f.rows.activity_log.push(
    { _id: "act-1", group: "study", kind: "exam-submit", at: new Date() },
    { _id: "act-2", group: "access", kind: "login", at: new Date() },
  );
  f.rows.blog_posts.push({
    _id: "post-1",
    slug: "post-1",
    category: "grammar",
    level: "A2",
    status: "published",
    published: true,
    publishedAt: new Date(),
  });
  f.rows.feedbacks.push(
    { id: "fb-new", category: "bug", status: "new" },
    { id: "fb-done", category: "lesson", status: "done" },
  );

  const stats = await (
    await f.call("overview", { range: "7d", timezone: "Asia/Ho_Chi_Minh" })
  ).json();

  assert.equal(stats.cefrBreakdown.length, 6);
  const a1 = stats.cefrBreakdown.find((x) => x.level === "A1");
  const b1 = stats.cefrBreakdown.find((x) => x.level === "B1");
  assert.equal(a1.exams, 1);
  assert.equal(a1.attempts, 1);
  assert.equal(a1.avgScore, 92);
  assert.equal(b1.attempts, 2);
  assert.equal(b1.avgScore, 65);

  assert.equal(stats.scoreDistribution.excellent, 1);
  assert.equal(stats.scoreDistribution.average, 1);
  assert.equal(stats.scoreDistribution.unscored, 1);
  assert.equal(stats.scoreDistribution.practiceCount, 2);
  assert.equal(stats.scoreDistribution.examCount, 1);
  assert.equal(stats.scoreDistribution.averageScore, 78.5);

  const readingSkill = stats.questionSkillBreakdown.find(
    (s) => s.skill === "reading",
  );
  assert.equal(readingSkill.count, 1);
  assert.equal(stats.examsByOrigin.sample, 1);
  assert.equal(stats.examsByOrigin.ai, 1);

  assert.equal(stats.activityBreakdown.total, 2);
  assert.equal(stats.activityBreakdown.logins, 1);
  assert.equal(stats.activityBreakdown.submissions, 1);
  assert.equal(stats.activityBreakdown.groups.study, 1);

  assert.equal(stats.userBreakdown.total, 3);
  assert.ok(stats.userBreakdown.roles.length >= 2);
  assert.equal(stats.blogCategoryBreakdown.grammar, 1);
  assert.equal(stats.feedbackBreakdown.new, 1);
  assert.equal(stats.feedbackBreakdown.done, 1);
  assert.ok(
    stats.growthSeries.every(
      (pt) =>
        typeof pt.attempts === "number" && typeof pt.activity === "number",
    ),
  );
});
