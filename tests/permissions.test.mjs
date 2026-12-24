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
  modules,
  normalizePermissions,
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
  // Built-in admin holds all management permissions (exams, questions, roles, modules, operations, feedback, attempts, settings, menu)
  // while remaining blocked from study & chat endpoints.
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
    author: ["EXAM_GENERATE", "EXAM_SEED", "CHAT_USE", "CHAT_ANYONE"],
  });
});
