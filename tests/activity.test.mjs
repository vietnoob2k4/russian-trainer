import { test } from "node:test";
import assert from "node:assert/strict";
import service from "../src/lib/server/exam/exam-service.mjs";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createActivityStore } from "../src/lib/server/activity/activity-store.mjs";
import { deviceOf } from "../src/lib/server/activity/activity-log.mjs";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createProfileStore } from "../src/lib/server/auth/profile-store.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import {
  activityDetail,
  activityGroups,
  activityKinds,
  activityPageOf,
} from "../src/lib/shared/activity.js";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const origin = "http://localhost:4173";
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const CHROME =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const credentials = {
  teacher: { username: "admin", password: "admin-test-password" },
  student: { username: "learner", password: "learner-test-password" },
};

async function fixture(t) {
  const clock = { now: Date.parse("2026-12-24T03:00:00Z") };
  const now = () => clock.now;
  const { db, rows, state } = fakeDatabase();
  const accounts = createAccountStore(db, now);
  const activity = createActivityStore(db, now);
  const app = createBackend({
    service,
    env: {},
    now,
    requireAccounts: true,
    databaseSettings: { username: "db", password: "db-password" },
    connect: async () => ({
      accounts,
      activity,
      admin: createAdminStore(db, now),
      profile: createProfileStore(db, now),
      store: createExamStore(db),
      forUser: (id) => createExamStore(db, `app-user:${id}`),
      close: async () => {},
    }),
  });
  t.after(() => app.close());
  await accounts.setup(credentials);

  /** Someone's browser: `post(path, body)` answers `{ status, body }`. */
  function browser(address = "203.0.113.7") {
    let cookie = "";
    return async function post(path, body = {}) {
      const response = await app.fetch(
        new Request(`${origin}/api/${path}`, {
          method: "POST",
          headers: {
            origin,
            "Content-Type": "application/json",
            "User-Agent": CHROME,
            cookie,
          },
          body: JSON.stringify(body),
        }),
        address,
      );
      const set = response.headers.get("set-cookie");
      if (set) cookie = set.split(";")[0];
      const answer = { status: response.status, body: await response.json() };
      await app.activitySettled();
      return answer;
    };
  }
  const signIn = async (login, address) => {
    const post = browser(address);
    assert.equal((await post("auth/login", login)).status, 200);
    return post;
  };
  const idOf = async (username) =>
    (await accounts.listUsers()).find((u) => u.username === username).id;
  const kinds = () => rows.activity_log.map((row) => row.kind);
  return { app, accounts, browser, clock, idOf, kinds, rows, signIn, state };
}

test("the catalogue of activities is consistent", () => {
  for (const [kind, words] of Object.entries(activityKinds)) {
    assert.equal(words.length, 3, kind);
    assert.ok(Object.hasOwn(activityGroups, words[0]), kind);
  }
  assert.equal(activityPageOf("/"), "/");
  assert.equal(activityPageOf("/history/abc"), "/history");
  assert.equal(activityPageOf("/admin/posts/a-post/edit"), "/admin/posts");
  for (const path of ["/login", "/nowhere", "", null, "constructor"])
    assert.equal(activityPageOf(path), null, String(path));
  assert.equal(deviceOf(CHROME), "Chrome · Windows");
  assert.equal(deviceOf(""), "");
});

test("a learner's session is logged with where it came from", async (t) => {
  const f = await fixture(t);
  const post = await f.signIn(credentials.student);
  assert.equal((await post("activity", { path: "/practice" })).status, 200);
  const exam = await post("exam", {
    level: "A1",
    topic: "Tổng hợp",
    count: 30,
    hints: false,
    mode: "sample",
  });
  assert.equal(exam.status, 200);
  const graded = await post("grade", {
    token: exam.body.token,
    answers: exam.body.questions.map((q) => q.options[0]),
  });
  assert.equal(graded.status, 200);
  await post("profile", { fullName: "Lan" });
  await post("auth/logout");

  assert.deepEqual(f.kinds(), [
    "login",
    "page",
    "exam-start",
    "exam-submit",
    "profile",
    "logout",
  ]);
  const learner = await f.idOf("learner");
  for (const row of f.rows.activity_log) {
    assert.equal(row.userId, learner);
    assert.equal(row.ip, "203.0.113.7");
    assert.equal(row.device, "Chrome · Windows");
    assert.equal(row.expiresAt.getTime(), f.clock.now + 90 * DAY);
  }
  const submitted = f.rows.activity_log[3];
  assert.deepEqual(submitted.data, {
    target: exam.body.title,
    count: 30,
    score: graded.body.score,
  });
  assert.equal(
    activityDetail(submitted.data, "vi"),
    `${exam.body.title} · 30 câu · ${graded.body.score}/100 điểm`,
  );
});

test("nothing typed, refused or done by visitors gets into the log", async (t) => {
  const f = await fixture(t);
  const visitor = f.browser();
  // A password typed into the wrong field must not be kept.
  await visitor("auth/login", { username: "my-secret", password: "x" });
  await visitor("activity", { path: "/practice" });
  await visitor("assistant", { text: "xin chào", lang: "vi-ru" });
  assert.deepEqual(f.kinds(), []);

  const post = await f.signIn(credentials.student);
  await post("admin/users", { action: "export" });
  await post("activity", { path: "/etc/passwd" });
  await post("exam/draft", { action: "delete", attemptId: "x" });
  await post("assistant", { text: "câu hỏi riêng tư", lang: "vi-ru" });
  assert.deepEqual(f.kinds(), ["login", "assistant"]);
  const saved = JSON.stringify(f.rows.activity_log);
  for (const text of ["riêng tư", "learner-test-password", "my-secret"])
    assert.ok(!saved.includes(text), text);
});

test("wrong passwords are logged on the account they were tried on", async (t) => {
  const f = await fixture(t);
  const stranger = f.browser("198.51.100.4");
  for (let i = 0; i < 3; i++)
    await stranger("auth/login", { username: " Learner ", password: "guess" });
  const [row, ...more] = f.rows.activity_log;
  assert.equal(more.length, 0);
  assert.equal(row.kind, "login-failed");
  assert.equal(row.userId, await f.idOf("learner"));
  assert.equal(row.ip, "198.51.100.4");
  assert.equal(row.count, 3);
});

test("the same thing in a row is one line that counts", async (t) => {
  const f = await fixture(t);
  const post = await f.signIn(credentials.student);
  const ask = () => post("assistant", { text: "привет", lang: "vi-ru" });
  const start = f.clock.now;
  await ask();
  f.clock.now += 9 * MINUTE;
  await ask();
  f.clock.now += 9 * MINUTE;
  await ask();
  let row = f.rows.activity_log.at(-1);
  assert.equal(row.count, 3);
  assert.equal(row.at.getTime(), start);
  assert.equal(row.lastAt.getTime(), f.clock.now);

  // Something else in between, or a longer break, starts a new line.
  await post("activity", { path: "/guide" });
  await ask();
  f.clock.now += 11 * MINUTE;
  await ask();
  assert.deepEqual(f.kinds(), [
    "login",
    "assistant",
    "page",
    "assistant",
    "assistant",
  ]);
  row = f.rows.activity_log.at(-1);
  assert.equal(row.count, 1);
});

test("what administrators do is logged with what they did it to", async (t) => {
  const f = await fixture(t);
  const post = await f.signIn(credentials.teacher);
  const admin = async (section, body) => {
    const answer = await post(`admin/${section}`, body);
    assert.equal(answer.status, 200, JSON.stringify(answer.body));
    return answer.body;
  };
  const { user } = await admin("users", {
    action: "create",
    username: "newcomer",
    password: "newcomer-password",
    roles: ["student"],
  });
  await admin("users", {
    action: "update",
    id: user.id,
    roles: ["student", "teacher"],
    disabled: true,
  });
  await admin("users", { action: "dismiss-reset", id: user.id });
  const { module: menu } = await admin("modules", {
    action: "create",
    code: "EXTRA",
    name: "Mục thêm",
  });
  await admin("modules", { action: "toggle", id: menu.id });
  await admin("modules", { action: "delete", id: menu.id });
  // Looking around is not an action of its own.
  await admin("users", {});
  await admin("exams", { action: "list" });

  const lines = f.rows.activity_log
    .slice(1)
    .map((row) => [row.kind, activityDetail(row.data, "vi")]);
  assert.deepEqual(lines, [
    ["users.create", "@newcomer · Người làm bài"],
    ["users.update", "@newcomer · Người ra đề, Người làm bài · khóa tài khoản"],
    ["users.dismiss-reset", "@newcomer"],
    ["modules.create", "Mục thêm"],
    ["modules.toggle", "Mục thêm · ẩn"],
    ["modules.delete", "Mục thêm"],
  ]);
  assert.ok(!JSON.stringify(f.rows.activity_log).includes("newcomer-password"));
});

test("the log is read by account, group and day, a page at a time", async (t) => {
  const f = await fixture(t);
  const learner = await f.signIn(credentials.student);
  for (const path of ["/portal", "/practice", "/guide"])
    await learner("activity", { path });
  f.clock.now += DAY;
  const admin = await f.signIn(credentials.teacher);
  const read = async (body) => (await admin("admin/activity", body)).body;

  const all = await read({ limit: 2 });
  assert.equal(all.total, 5);
  assert.equal(all.hasMore, true);
  assert.deepEqual(
    all.rows.map((row) => row.kind),
    ["login", "page"],
  );
  assert.deepEqual(all.groupCounts, {
    access: 2,
    page: 3,
    study: 0,
    chat: 0,
    social: 0,
    admin: 0,
    all: 5,
  });
  const userId = await f.idOf("learner");
  const own = await read({ userId, group: "page", offset: 2, limit: 2 });
  assert.equal(own.total, 3);
  assert.equal(own.hasMore, false);
  assert.deepEqual(
    own.rows.map((row) => row.data.page),
    ["/portal"],
  );
  assert.equal(own.groupCounts.all, 4);
  assert.deepEqual(own.summary, { logins: 1, submissions: 0 });
  assert.equal(own.users.length, 2);
  assert.ok(!JSON.stringify(own).includes("passwordHash"));

  // Days are those of Vietnam: 03:00 UTC is 10 o'clock there.
  assert.equal((await read({ to: "2026-12-24" })).total, 4);
  assert.equal((await read({ from: "2026-12-25" })).total, 1);
  assert.equal((await read({ from: "2026-12-26" })).total, 0);

  const file = await read({ action: "export", userId });
  assert.equal(file.total, 4);
  assert.match(file.csv, /learner,,Mở trang,Mở trang,Cách học hiệu quả,1,/);
  for (const [body, status] of [
    [{ userId: "nobody" }, 404],
    [{ group: "everything" }, 400],
    [{ from: "24/12/2026" }, 400],
    [{ from: "2026-12-25", to: "2026-12-24" }, 400],
    [{ offset: -1 }, 400],
    [{ userId: { $ne: null } }, 404],
  ])
    assert.equal(
      (await admin("admin/activity", body)).status,
      status,
      JSON.stringify(body),
    );
});

test("only those with the right to it can read the log", async (t) => {
  const f = await fixture(t);
  assert.equal((await f.browser()("admin/activity")).status, 401);
  const admin = await f.signIn(credentials.teacher);
  const learner = await f.signIn(credentials.student);
  assert.equal((await learner("admin/activity")).status, 403);

  const member = async (name, permissions) => {
    const { role } = (
      await admin("admin/roles", { action: "create", name, permissions })
    ).body;
    const login = { username: name, password: "member-password" };
    await admin("admin/users", {
      action: "create",
      ...login,
      roles: [role.code],
    });
    return f.signIn(login);
  };
  const clerk = await member("clerk", ["USER_VIEW"]);
  assert.equal((await clerk("admin/activity")).status, 403);
  const auditor = await member("auditor", ["USER_ACTIVITY"]);
  assert.equal((await auditor("admin/activity")).status, 200);
  const menu = (await auditor("menu")).body.modules.flatMap((m) =>
    m.operations.map((o) => o.url),
  );
  assert.ok(menu.includes("/admin/activity"));
  // Teachers never read what everybody does.
  const lecturer = await admin("admin/roles", {
    action: "create",
    name: "Giáo viên A1",
    permissions: ["USER_ACTIVITY"],
  });
  assert.equal(lecturer.status, 400);
});

test("a log that cannot be written never stops the action itself", async (t) => {
  const f = await fixture(t);
  const post = await f.signIn(credentials.student);
  f.state.failWritesTo = "activity_log";
  const ask = () => post("assistant", { text: "привет", lang: "vi-ru" });
  assert.equal((await ask()).status, 200);
  f.state.failWritesTo = null;
  // The line that was never saved is not counted up.
  assert.equal((await ask()).status, 200);
  assert.deepEqual(f.kinds(), ["login", "assistant"]);
  assert.equal(f.rows.activity_log[1].count, 1);
});

test("menus saved before the log existed get its entry once", async (t) => {
  const f = await fixture(t);
  const { admin_modules: modules, admin_operations: operations } = f.rows;
  modules.push({ _id: "mod-users-access", code: "USERS_ACCESS", order: 2 });
  const admin = await f.signIn(credentials.teacher);
  const inMenu = () =>
    operations.filter((o) => o.url === "/admin/activity").length;
  await admin("menu");
  assert.equal(inMenu(), 1);
  await admin("admin/operations", {
    action: "delete",
    id: "op-users-activity",
  });
  assert.equal(inMenu(), 0);
  await admin("menu");
  assert.equal(inMenu(), 0);
});
