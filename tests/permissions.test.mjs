import test from "node:test";
import assert from "node:assert/strict";
import service from "../src/lib/server/exam/exam-service.mjs";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import {
  ADMIN_PERMISSIONS,
  adminSections,
  allPermissions,
  builtInRoles,
  canUseStudyRoutes,
  isAdminWorkspaceUser,
  isStudyPathname,
  landingPathFor,
  modules,
  normalizePermissions,
  usesBlogOverview,
} from "../src/lib/shared/permissions.js";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const origin = "http://localhost:4173";
const MINUTE = 60 * 1000;
const credentials = {
  teacher: { username: "admin", password: "admin-test-password" },
  student: { username: "learner", password: "learner-test-password" },
};
const request = (path, body = {}, cookie = "") =>
  new Request(`${origin}${path}`, {
    method: "POST",
    headers: { origin, "Content-Type": "application/json", cookie },
    body: JSON.stringify(body),
  });

async function fixture(t) {
  const clock = { now: Date.now() };
  const { db, rows } = fakeDatabase();
  const accounts = createAccountStore(db, () => clock.now);
  const app = createBackend({
    service,
    env: {},
    requireAccounts: true,
    databaseSettings: { username: "db", password: "db-password" },
    connect: async () => ({
      accounts,
      admin: createAdminStore(db),
      store: createExamStore(db),
      forUser: (id) => createExamStore(db, `app-user:${id}`),
      close: async () => {},
    }),
  });
  t.after(() => app.close());
  await accounts.setup(credentials);
  const signIn = async (body) =>
    `russo.account=${await accounts.createSession(await accounts.login(body))}`;
  const adminCookie = await signIn(credentials.teacher);
  // Seed a full-permission operator role in the fixture to test role/exam/question RBAC
  // separately from the scoped built-in `admin` role.
  rows.accounts[0].roles = [
    {
      code: "operator",
      name: "Operator",
      permissions: allPermissions,
      active: true,
    },
  ];
  const adminUser = await accounts.login(credentials.teacher);
  await accounts.manageUser(
    {
      action: "create",
      username: "operator",
      password: "operator-password",
      roles: ["operator"],
    },
    adminUser,
  );
  const opCookie = await signIn({
    username: "operator",
    password: "operator-password",
  });
  const call = async (section, body, cookie = opCookie) => {
    const response = await app.fetch(
      request(`/api/admin/${section}`, body, cookie),
    );
    return { status: response.status, body: await response.json() };
  };
  /** Creates a role holding `permissions` and signs in a new user with it. */
  const member = async (name, permissions, extraRoles = []) => {
    const created = await call("roles", {
      action: "create",
      name,
      permissions,
    });
    assert.equal(created.status, 200);
    const login = { username: `user-${name}`, password: "member-password" };
    const user = await call("users", {
      action: "create",
      ...login,
      roles: [created.body.role.code, ...extraRoles],
    });
    assert.equal(user.status, 200);
    return {
      code: created.body.role.code,
      id: user.body.user.id,
      login,
      cookie: await signIn(login),
    };
  };
  const idOf = async (username) =>
    (await accounts.listUsers()).find((u) => u.username === username).id;
  return {
    app,
    accounts,
    rows,
    clock,
    call,
    member,
    signIn,
    idOf,
    adminCookie,
    opCookie,
  };
}

test("the catalogue is consistent and view rights are implied", () => {
  assert.equal(new Set(allPermissions).size, allPermissions.length);
  for (const { view, section, operations } of modules)
    if (section) assert.ok(operations.some(([code]) => code === view));
  assert.deepEqual(normalizePermissions(["BLOG_DELETE", "UNKNOWN"]), [
    "BLOG_VIEW",
    "BLOG_DELETE",
  ]);
  // Creating exams does not open the admin page with its answer keys.
  assert.deepEqual(adminSections({ permissions: ["EXAM_SEED"] }), []);
});

test("each admin action needs its own permission", async (t) => {
  const f = await fixture(t);
  const viewer = await f.member("viewer", ["USER_VIEW", "EXAM_VIEW"]);
  assert.equal((await f.call("exams", {}, viewer.cookie)).status, 200);
  const users = await f.call("users", {}, viewer.cookie);
  assert.equal(users.status, 200);
  assert.deepEqual(users.body.resetRequests, []);
  for (const [section, body] of [
    ["overview", {}],
    ["roles", {}],
    ["modules", {}],
    ["operations", {}],
    ["questions", {}],
    ["attempts", {}],
    ["blog", {}],
    ["settings", {}],
    ["exams", { action: "update", id: "x", title: "x" }],
    ["users", { action: "create", username: "abc", password: "12345678" }],
    ["users", { action: "update", id: viewer.id }],
    ["users", { action: "unlock", id: viewer.id }],
    ["users", { action: "password", id: viewer.id, password: "12345678" }],
    ["users", { action: "recovery", id: viewer.id }],
    ["users", { action: "dismiss-reset", id: viewer.id }],
    ["roles", { action: "create", name: "x", permissions: [] }],
    ["roles", { action: "delete", code: viewer.code }],
  ]) {
    const refused = await f.call(section, body, viewer.cookie);
    assert.equal(refused.status, 403, `${section} ${body.action}`);
    assert.equal(refused.body.code, "FORBIDDEN");
  }
  const studentMember = await f.member("plain", ["CHAT_USE"]);
  assert.equal((await f.call("menu", {}, studentMember.cookie)).status, 403);
  const viewerMenu = await f.call("menu", {}, viewer.cookie);
  assert.equal(viewerMenu.status, 200);
  const viewerCodes = viewerMenu.body.modules.flatMap((m) =>
    m.operations.map((o) => o.code),
  );
  assert.ok(viewerCodes.includes("USER_LIST"));
  assert.ok(!viewerCodes.includes("MODULE_MANAGE"));
  // Built-in admin holds all management and chat permissions (exams, questions, roles, modules, operations, feedback, attempts, settings, menu)
  // while remaining blocked from study endpoints.
  for (const section of [
    "exams",
    "questions",
    "roles",
    "modules",
    "operations",
    "feedback",
    "attempts",
    "settings",
    "menu",
  ]) {
    assert.equal((await f.call(section, {}, f.adminCookie)).status, 200);
  }
  assert.equal((await f.call("exams", { action: "drop" })).status, 400);
  assert.equal((await f.call("exams", { action: "toString" })).status, 400);
  assert.equal((await f.call("constructor", {})).status, 404);
});

test("creating exams follows permissions, and roles add up", async (t) => {
  const f = await fixture(t);
  const seed = (cookie) => f.app.fetch(request("/api/exams/seed", {}, cookie));
  const editor = await f.member("editor", ["BLOG_VIEW"], ["teacher"]);
  assert.equal((await seed(editor.cookie)).status, 200);
  const only = await f.member("generator", ["EXAM_GENERATE"]);
  assert.equal((await seed(only.cookie)).status, 403);
  const fresh = await f.app.fetch(
    request("/api/exam", { fresh: true }, await f.signIn(credentials.student)),
  );
  assert.equal(fresh.status, 403);
});

test("editing or disabling a role takes effect on open sessions", async (t) => {
  const f = await fixture(t);
  const m = await f.member("reader", ["EXAM_VIEW"]);
  const save = (patch) =>
    f.call("roles", {
      action: "update",
      code: m.code,
      name: "reader",
      active: true,
      permissions: ["EXAM_VIEW"],
      ...patch,
    });
  assert.equal((await save({ permissions: ["QUESTION_VIEW"] })).status, 200);
  assert.equal((await f.call("exams", {}, m.cookie)).status, 403);
  assert.equal((await f.call("questions", {}, m.cookie)).status, 200);
  assert.equal((await save({ active: false })).status, 200);
  assert.equal((await f.call("exams", {}, m.cookie)).status, 403);
  assert.equal(
    (await f.call("roles", { action: "delete", code: m.code })).status,
    409,
  );
  await f.call("users", {
    action: "update",
    id: m.id,
    roles: ["student"],
    disabled: false,
  });
  assert.equal(
    (await f.call("roles", { action: "delete", code: m.code })).status,
    200,
  );
});

test("built-in and invalid roles are protected", async (t) => {
  const f = await fixture(t);
  for (const [body, status] of [
    [{ action: "update", code: "admin", permissions: [] }, 409],
    [{ action: "delete", code: "admin" }, 409],
    [{ action: "delete", code: "teacher" }, 409],
    [{ action: "create", name: "", permissions: [] }, 400],
    [{ action: "create", name: "x", permissions: ["NOPE"] }, 400],
    [{ action: "create", name: "x" }, 400],
    [{ action: "create", name: "người RA đề", permissions: [] }, 409],
    [{ action: "update", code: "missing", permissions: [] }, 404],
  ])
    assert.equal((await f.call("roles", body)).status, status, body.action);
  const learner = await f.idOf("learner");
  for (const roles of [[], ["missing"], "admin", [{}]])
    assert.equal(
      (
        await f.call("users", {
          action: "update",
          id: learner,
          roles,
          disabled: false,
        })
      ).status,
      400,
    );
  // The default rights of the other built-in roles can be changed.
  assert.equal(
    (
      await f.call("roles", {
        action: "update",
        code: "student",
        permissions: ["EXAM_SEED"],
      })
    ).status,
    200,
  );
  assert.deepEqual((await f.accounts.login(credentials.student)).permissions, [
    "EXAM_SEED",
  ]);
});

test("nobody can reach rights beyond their own", async (t) => {
  const f = await fixture(t);
  const m = await f.member("manager", [
    "USER_CREATE",
    "USER_UPDATE",
    "USER_PASSWORD",
    "ROLE_MANAGE",
    "CHAT_USE",
  ]);
  const admin = await f.idOf("admin");
  const learner = await f.idOf("learner");
  // A switched-off role is judged by what it would grant once switched on.
  const strong = await f.call("roles", {
    action: "create",
    name: "strong",
    permissions: ["SETTINGS_VIEW"],
  });
  await f.call("roles", {
    action: "update",
    ...strong.body.role,
    active: false,
  });
  const update = (id, roles) => ({
    action: "update",
    id,
    roles,
    disabled: false,
  });
  for (const [section, body, status] of [
    ["users", update(m.id, ["admin"]), 409],
    ["users", update(learner, ["admin"]), 403],
    ["users", update(learner, ["teacher"]), 403],
    ["users", update(learner, ["strong"]), 403],
    ["users", update(admin, ["student"]), 403],
    ["users", { action: "password", id: admin, password: "12345678" }, 403],
    ["users", { action: "recovery", id: admin }, 403],
    [
      "users",
      {
        action: "create",
        username: "second",
        password: "12345678",
        role: "admin",
      },
      403,
    ],
    [
      "roles",
      { action: "create", name: "more", permissions: ["BLOG_VIEW"] },
      403,
    ],
    [
      "roles",
      {
        action: "update",
        code: m.code,
        name: "manager",
        active: true,
        permissions: allPermissions,
      },
      403,
    ],
    ["roles", { action: "update", code: "teacher", permissions: [] }, 403],
    // Within their own rights everything works.
    ["users", update(learner, [m.code]), 200],
    ["users", { action: "password", id: learner, password: "12345678" }, 200],
    [
      "roles",
      { action: "create", name: "less", permissions: ["USER_VIEW"] },
      200,
    ],
  ])
    assert.equal(
      (await f.call(section, body, m.cookie)).status,
      status,
      JSON.stringify(body),
    );
});

test("five wrong passwords lock an account for fifteen minutes", async (t) => {
  const f = await fixture(t);
  const wrong = { username: "learner", password: "wrong-password" };
  const fails = (body, status) =>
    assert.rejects(f.accounts.login(body), { status });
  const session = await f.signIn(credentials.student);
  // A successful login starts the count again.
  for (let i = 0; i < 4; i++) await fails(wrong, 401);
  await f.accounts.login(credentials.student);
  for (let i = 0; i < 4; i++) await fails(wrong, 401);
  await fails(wrong, 423);
  await fails(credentials.student, 423);
  assert.ok(await f.accounts.getUser(session.split("=")[1]));
  f.clock.now += 15 * MINUTE;
  await f.accounts.login(credentials.student);
  assert.equal("lockedUntil" in f.rows.accounts[0].users[1], false);

  // Unknown names answer the same way, so a lock does not confirm a name.
  const missing = { username: "nobody", password: "wrong-password" };
  for (let i = 0; i < 4; i++) await fails(missing, 401);
  await fails(missing, 423);

  // An administrator can lift the lock; so does a new password.
  const learner = await f.idOf("learner");
  const lock = async () => {
    for (let i = 0; i < 5; i++) await f.accounts.login(wrong).catch(() => {});
  };
  await lock();
  assert.ok(
    (await f.call("users", {})).body.users.find((u) => u.id === learner)
      .lockedUntil,
  );
  assert.equal(
    (await f.call("users", { action: "unlock", id: learner })).status,
    200,
  );
  await f.accounts.login(credentials.student);
  await lock();
  const password = "replacement-password";
  await f.call("users", { action: "password", id: learner, password });
  await f.accounts.login({ username: "learner", password });
});

test("accounts saved before roles existed keep their rights", async (t) => {
  const f = await fixture(t);
  const [installation] = f.rows.accounts;
  installation.users.push({
    ...installation.users[1],
    id: "author",
    username: "author",
    role: "teacher",
    admin: false,
  });
  for (const user of installation.users) delete user.roles;
  delete installation.users[0].admin;
  const rights = Object.fromEntries(
    (await f.accounts.listUsers()).map((u) => [u.username, u.permissions]),
  );
  assert.deepEqual(rights, {
    admin: ADMIN_PERMISSIONS,
    operator: ["CHAT_USE"],
    learner: ["CHAT_USE"],
    author: builtInRoles.teacher.permissions,
  });
});

test("teacher roles cannot receive account/role permissions and manage classes + assignments cleanly", async (t) => {
  const f = await fixture(t);
  // Attempting to add USER_VIEW or ROLE_VIEW to teacher or a custom giao-vien role is rejected
  const editBuiltInTeacher = await f.call("roles", {
    action: "update",
    code: "teacher",
    permissions: ["CLASS_VIEW", "USER_VIEW"],
  });
  assert.equal(editBuiltInTeacher.status, 400);

  const createGiaoVienBad = await f.call("roles", {
    action: "create",
    name: "Giáo viên A1",
    permissions: ["CLASS_VIEW", "ROLE_MANAGE"],
  });
  assert.equal(createGiaoVienBad.status, 400);

  const createGiaoVienOk = await f.call("roles", {
    action: "create",
    name: "Giáo viên lớp",
    permissions: ["CLASS_VIEW", "CLASS_MANAGE", "ASSIGNMENT_MANAGE"],
  });
  assert.equal(createGiaoVienOk.status, 200);
  const gvCode = createGiaoVienOk.body.role.code;

  // Even if legacy DB data persisted USER_VIEW/ROLE_VIEW on teacher/giao-vien, rolesOf strips them
  f.rows.accounts[0].roles.push({
    code: "giao-vien",
    name: "Giảng viên",
    permissions: [
      "USER_VIEW",
      "ROLE_MANAGE",
      "CLASS_VIEW",
      "CLASS_MANAGE",
      "ASSIGNMENT_MANAGE",
    ],
    active: true,
  });
  const roles = await f.accounts.listRoles();
  const gv = roles.find((r) => r.code === "giao-vien");
  assert.ok(!gv.permissions.includes("USER_VIEW"));
  assert.ok(!gv.permissions.includes("ROLE_MANAGE"));
  assert.ok(gv.permissions.includes("CLASS_VIEW"));

  // Teacher cannot reach users/roles/modules/operations APIs
  const gvUser = await f.call("users", {
    action: "create",
    username: "gv1",
    password: "gv-password-123",
    roles: [gvCode],
  });
  assert.equal(gvUser.status, 200);
  const gvCookie = await f.signIn({
    username: "gv1",
    password: "gv-password-123",
  });
  for (const sec of ["users", "roles", "modules", "operations"]) {
    const res = await f.call(sec, {}, gvCookie);
    assert.equal(res.status, 403, `Expected 403 for teacher on ${sec}`);
  }
});

test("role routing keeps bloggers and non-study staff out of learner routes", () => {
  const admin = { isAdmin: true, permissions: ADMIN_PERMISSIONS };
  const bloggerWithOverview = {
    isAdmin: false,
    permissions: ["CHAT_USE", "OVERVIEW_VIEW", "BLOG_VIEW", "BLOG_CREATE"],
  };
  const bloggerPostsOnly = {
    isAdmin: false,
    permissions: ["CHAT_USE", "BLOG_VIEW", "BLOG_CREATE"],
  };
  const lecturer = {
    isAdmin: false,
    permissions: ["EXAM_GENERATE", "EXAM_SEED", "EXAM_VIEW", "CHAT_USE"],
  };
  const student = {
    isAdmin: false,
    permissions: ["CHAT_USE"],
  };

  assert.equal(isAdminWorkspaceUser(admin), true);
  assert.equal(canUseStudyRoutes(admin), false);
  assert.equal(landingPathFor(admin), "/admin");

  assert.equal(isAdminWorkspaceUser(bloggerWithOverview), true);
  assert.equal(canUseStudyRoutes(bloggerWithOverview), false);
  assert.equal(landingPathFor(bloggerWithOverview), "/admin");

  assert.equal(isAdminWorkspaceUser(bloggerPostsOnly), true);
  assert.equal(canUseStudyRoutes(bloggerPostsOnly), false);
  assert.equal(landingPathFor(bloggerPostsOnly), "/admin/posts");

  assert.equal(isAdminWorkspaceUser(lecturer), true);
  assert.equal(canUseStudyRoutes(lecturer), true);
  assert.equal(landingPathFor(lecturer), "/admin/exercises");

  assert.equal(isAdminWorkspaceUser(student), false);
  assert.equal(canUseStudyRoutes(student), true);
  assert.equal(landingPathFor(student), "/portal");

  assert.equal(isStudyPathname("/portal"), true);
  assert.equal(isStudyPathname("/history/attempt-1"), true);
  assert.equal(isStudyPathname("/admin/posts"), false);
  assert.equal(isStudyPathname("/messages"), false);
});

test("blog staff get a blog-only overview without account data", async (t) => {
  const f = await fixture(t);
  const blogger = await f.member("blogger", ["OVERVIEW_VIEW", "BLOG_VIEW"]);
  const res = await f.call("overview", {}, blogger.cookie);
  assert.equal(res.status, 200);
  const { body } = res;
  assert.equal(body.scope, "blog");
  assert.ok(Array.isArray(body.recentPosts));
  assert.equal(typeof body.postStatusBreakdown.total, "number");
  assert.equal(typeof body.categoryBreakdown.grammar, "number");
  assert.equal(body.levelBreakdown.length, 6);
  for (const key of ["kpis", "recentUsers", "growthSeries", "userCount"])
    assert.ok(!(key in body), key);
  assert.equal(
    (await f.call("overview", { action: "export" }, blogger.cookie)).status,
    403,
  );
  assert.ok((await f.call("overview")).body.kpis);

  const permissions = ["OVERVIEW_VIEW", "BLOG_VIEW"];
  assert.equal(usesBlogOverview({ permissions }), true);
  assert.equal(usesBlogOverview({ permissions, isAdmin: true }), false);
  assert.equal(
    usesBlogOverview({ permissions: [...permissions, "USER_VIEW"] }),
    false,
  );
  assert.equal(usesBlogOverview({ permissions: ["OVERVIEW_VIEW"] }), false);
});

test("bloggers manage only their own articles and moderators approve them", async (t) => {
  const f = await fixture(t);
  const rights = ["BLOG_CREATE", "BLOG_UPDATE", "BLOG_DELETE"];
  const a = await f.member("writer-a", ["OVERVIEW_VIEW", ...rights]);
  const b = await f.member("writer-b", rights);
  const blog = (body, who) =>
    f.call("blog", body, who?.cookie ?? f.adminCookie);
  const draft = {
    titleVi: "Bài của A",
    excerptVi: "Mô tả",
    sectionsVi: [{ heading: "Mục 1", paragraphs: ["Nội dung cũ"] }],
  };

  // Status and ownership sent by a blogger are ignored.
  const made = await blog(
    { action: "create", ...draft, status: "published", authorId: b.id },
    a,
  );
  assert.equal(made.status, 200);
  assert.equal(made.body.post.status, "draft");
  assert.equal(made.body.post.authorId, a.id);
  const id = made.body.post.slug;

  for (const body of [
    { action: "detail", id },
    { action: "update", id, titleVi: "Chiếm bài" },
    { action: "delete", id },
  ])
    assert.equal((await blog(body, b)).status, 404, body.action);
  const listB = (await blog({ action: "list" }, b)).body;
  assert.equal(listB.total, 0);
  assert.equal(listB.statusCounts.all, 0);
  assert.equal((await blog({ action: "list" }, a)).body.total, 1);
  assert.equal(
    (await f.call("overview", {}, a.cookie)).body.postStatusBreakdown.total,
    1,
  );
  assert.equal((await blog({ action: "seed" }, a)).status, 403);

  const sent = await blog({ action: "update", id, status: "pending" }, a);
  assert.equal(sent.body.post.status, "pending");
  assert.equal((await blog({ action: "approve", id }, a)).status, 403);
  // An edit after the moderator opened the article makes the approval stale.
  await blog({ action: "update", id, excerptVi: "Mô tả mới" }, a);
  assert.equal(
    (
      await blog({
        action: "approve",
        id,
        expectedVersion: sent.body.post.version,
      })
    ).status,
    409,
  );
  assert.equal(
    (await blog({ action: "approve", id })).body.post.status,
    "published",
  );

  // Edits to a published article wait for approval without touching it.
  const edit = (text) =>
    blog(
      {
        action: "update",
        id,
        sectionsVi: [{ heading: "Mục 1", paragraphs: [text] }],
      },
      a,
    );
  const textOf = (post) => post.sectionsVi[0].paragraphs[0];
  const edited = (await edit("Bản sửa 1")).body.post;
  assert.equal(edited.status, "published");
  assert.equal(textOf(edited), "Nội dung cũ");
  const queue = (await blog({ action: "list", status: "pending" })).body;
  assert.equal(queue.total, 1);
  assert.equal(queue.statusCounts.revisions, 1);
  assert.equal(
    (await blog({ action: "update", id, titleVi: "Admin sửa" })).status,
    409,
  );
  const rejected = (
    await blog({ action: "reject", id, reason: "Cần viết rõ hơn nhé" })
  ).body.post;
  assert.equal(rejected.status, "published");
  assert.equal(rejected.pendingRevision, null);
  assert.equal(textOf(rejected), "Nội dung cũ");
  await edit("Bản sửa 2");
  const approved = (await blog({ action: "approve", id })).body.post;
  assert.equal(textOf(approved), "Bản sửa 2");

  assert.equal((await blog({ action: "delete", id }, a)).status, 200);
  const byAdmin = await blog({ action: "create", ...draft });
  assert.equal(byAdmin.body.post.status, "published");
  assert.ok(byAdmin.body.post.publishedAt);
});
