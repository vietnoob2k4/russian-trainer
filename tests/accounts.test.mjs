import { test } from "node:test";
import assert from "node:assert/strict";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createProfileStore } from "../src/lib/server/auth/profile-store.mjs";
import {
  avatarPublicIdFor,
  decodeAvatarImage,
  deleteCloudinaryAvatar,
  signCloudinaryParams,
  uploadAvatarToCloudinary,
} from "../src/lib/server/media/cloudinary.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import service from "../src/lib/server/exam/exam-service.mjs";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const credentials = {
  teacher: { username: "teacher", password: "test-teacher-password" },
  student: { username: "student", password: "test-student-password" },
};
function request(path, body, cookie, origin = "http://localhost:4173") {
  return new Request(`http://localhost:4173${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      origin,
      ...(cookie ? { cookie } : {}),
      "Content-Type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
const cookieOf = (response) => response.headers.get("set-cookie").split(";")[0];
function fixture(now = Date.now, env = { RECOVERY_KEY: "test-recovery-key" }) {
  const { db, rows, state } = fakeDatabase();
  const accounts = createAccountStore(db, now);
  const admin = createAdminStore(db, now);
  const profile = createProfileStore(db, now);
  const connection = {
    accounts,
    admin,
    profile,
    store: createExamStore(db),
    forUser: (id) => createExamStore(db, `app-user:${id}`),
    close: async () => {},
  };
  const backend = () =>
    createBackend({
      service,
      env,
      requireAccounts: true,
      databaseSettings: { username: "db-user", password: "db-password" },
      connect: async () => connection,
      now,
    });
  return { accounts, backend, rows, state, connection };
}

test("setup is atomic, credentials are hashed, sessions survive backend restart and expire", async () => {
  let time = Date.now();
  const f = fixture(() => time);
  assert.equal(await f.accounts.configured(), false);
  const results = await Promise.allSettled([
    f.accounts.setup(credentials),
    f.accounts.setup(credentials),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(results.find((r) => r.status === "rejected").reason.status, 409);
  assert.equal(f.rows.accounts.length, 1);
  assert.equal(f.rows.accounts[0].users.length, 2);
  assert.ok(
    !JSON.stringify(f.rows.accounts).includes(credentials.teacher.password),
  );
  assert.notEqual(
    f.rows.accounts[0].users[0].salt,
    f.rows.accounts[0].users[1].salt,
  );
  const teacher = await f.accounts.login({
    ...credentials.teacher,
    username: " TEACHER ",
  });
  assert.deepEqual(Object.keys(teacher).sort(), [
    "id",
    "isAdmin",
    "permissions",
    "role",
    "roles",
    "username",
  ]);
  const token = await f.accounts.createSession(teacher);
  assert.notEqual(f.rows.account_sessions[0]._id, token);
  assert.deepEqual(
    await createAccountStore(
      {
        collection: (name) => ({
          findOne: async (query) =>
            f.rows[name].find((row) => row._id === query._id),
        }),
      },
      () => time,
    ).getUser(token),
    teacher,
  );
  time += 12 * 60 * 60 * 1000;
  assert.equal(await f.accounts.getUser(token), null);
  await assert.rejects(
    f.accounts.login({ username: "student", password: "wrong" }),
    { status: 401 },
  );
  await assert.rejects(
    f.accounts.login({ username: "missing", password: "wrong" }),
    { status: 401 },
  );
});

test("invalid setup does not create partial accounts", async () => {
  const f = fixture();
  await assert.rejects(
    f.accounts.setup({
      ...credentials,
      student: { username: "teacher", password: "password123" },
    }),
    { status: 400 },
  );
  await assert.rejects(
    f.accounts.setup({
      ...credentials,
      student: { username: "student", password: "short" },
    }),
    { status: 400 },
  );
  assert.equal(f.rows.accounts.length, 0);
});

test("server enforces roles, shares saved exams, isolates attempts and revokes logout sessions", async (t) => {
  const f = fixture();
  const app = f.backend();
  t.after(() => app.close());
  assert.equal((await app.fetch(request("/api/exams", {}))).status, 401);
  const setup = await app.fetch(request("/api/auth/setup", credentials));
  assert.equal(setup.status, 200);
  assert.match(setup.headers.get("set-cookie"), /HttpOnly; SameSite=Strict/);
  const adminCookie = cookieOf(setup);
  const adminUser = (await setup.json()).user;

  // Admin cannot access study/exam endpoints (403 ADMIN_NO_STUDY).
  assert.equal(
    (await app.fetch(request("/api/exams/seed", {}, adminCookie))).status,
    403,
  );
  assert.equal(
    (await app.fetch(request("/api/exams", {}, adminCookie))).status,
    403,
  );
  assert.equal(
    (await app.fetch(request("/api/history", {}, adminCookie))).status,
    403,
  );
  assert.equal(
    (await app.fetch(request("/api/stats", undefined, adminCookie))).status,
    403,
  );

  // Admin creates a non-admin teacher account who can seed/manage study content.
  const createAuthor = await app.fetch(
    request(
      "/api/admin/users",
      {
        action: "create",
        username: "author1",
        password: "author-password-123",
        role: "teacher",
      },
      adminCookie,
    ),
  );
  assert.equal(createAuthor.status, 200);
  const teacherLogin = await app.fetch(
    request("/api/auth/login", {
      username: "author1",
      password: "author-password-123",
    }),
  );
  assert.equal(teacherLogin.status, 200);
  const teacherCookie = cookieOf(teacherLogin);

  const login = await app.fetch(
    request("/api/auth/login", { ...credentials.student, role: "teacher" }),
  );
  assert.equal(login.status, 200);
  const studentCookie = cookieOf(login);
  assert.equal((await login.json()).user.role, "student");
  assert.equal(
    (await app.fetch(request("/api/auth/setup", credentials))).status,
    409,
  );
  assert.equal(
    (await app.fetch(request("/api/exams/seed", {}, studentCookie))).status,
    403,
  );
  assert.equal(
    (await app.fetch(request("/api/exams/seed-skills", {}, studentCookie)))
      .status,
    403,
  );
  assert.equal(
    (await app.fetch(request("/api/exam", { fresh: true }, studentCookie)))
      .status,
    403,
  );
  assert.equal(
    (await app.fetch(request("/api/exams/seed", {}, teacherCookie))).status,
    200,
  );
  const library = await (
    await app.fetch(request("/api/exams", {}, studentCookie))
  ).json();
  assert.equal(library.exams.length, 6);
  const configuration = {
    level: "A1",
    topic: "Tổng hợp",
    count: 30,
    hints: false,
    mode: "ai",
    examId: library.exams[0].id,
  };
  const examResponse = await app.fetch(
    request("/api/exam", configuration, studentCookie),
  );
  assert.equal(examResponse.status, 200);
  const exam = await examResponse.json();
  const submission = {
    token: exam.token,
    answers: exam.questions.map((q) => q.options[0]),
  };
  assert.notEqual(
    (await app.fetch(request("/api/grade", submission, teacherCookie))).status,
    200,
  );
  assert.equal(
    (await app.fetch(request("/api/grade", submission, studentCookie))).status,
    200,
  );
  const history = await (
    await app.fetch(request("/api/history", {}, studentCookie))
  ).json();
  assert.equal(history.attempts.length, 1);
  assert.equal(
    (await (await app.fetch(request("/api/history", {}, teacherCookie))).json())
      .attempts.length,
    0,
  );
  assert.equal(
    (
      await app.fetch(
        request(
          "/api/history/detail",
          { id: history.attempts[0].id },
          teacherCookie,
        ),
      )
    ).status,
    404,
  );
  const restarted = f.backend();
  t.after(() => restarted.close());
  assert.equal(
    (
      await (
        await restarted.fetch(request("/api/status", undefined, adminCookie))
      ).json()
    ).user.id,
    adminUser.id,
  );
  assert.equal(
    (await app.fetch(request("/api/auth/logout", {}, studentCookie))).status,
    200,
  );
  assert.equal(
    (await app.fetch(request("/api/exams", {}, studentCookie))).status,
    401,
  );
  assert.equal(
    (
      await app.fetch(
        request(
          "/api/auth/login",
          credentials.student,
          undefined,
          "https://foreign.example",
        ),
      )
    ).status,
    403,
  );
});

test("login rate limit and database failures do not expose internals", async (t) => {
  const f = fixture();
  const app = f.backend();
  t.after(() => app.close());
  await f.accounts.setup(credentials);
  for (let i = 0; i < 10; i++)
    assert.equal(
      (
        await app.fetch(
          request("/api/auth/login", {
            username: "student",
            password: "wrong",
          }),
        )
      ).status,
      // The fifth wrong password also locks the account itself.
      i < 4 ? 401 : 423,
    );
  assert.equal(
    (await app.fetch(request("/api/auth/login", credentials.student))).status,
    429,
  );
  f.state.readError = true;
  const response = await app.fetch(request("/api/status"));
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes("offline"));
});

test("forgot-password request, one-time recovery code, master recovery and self-service password change work securely", async (t) => {
  let time = Date.now();
  const f = fixture(() => time);
  const app = f.backend();
  t.after(() => app.close());

  // Cannot use forgot-password before initial setup
  assert.equal(
    (
      await app.fetch(
        request("/api/auth/forgot-password", {
          action: "request",
          username: "student",
        }),
      )
    ).status,
    409,
  );

  await app.fetch(request("/api/auth/setup", credentials));
  const studentLogin = await app.fetch(
    request("/api/auth/login", credentials.student),
  );
  const oldStudentCookie = cookieOf(studentLogin);

  // Anti-enumeration reset request works for both real and unknown usernames
  const reqReal = await app.fetch(
    request("/api/auth/forgot-password", {
      action: "request",
      username: "student",
      note: "Quên mật khẩu học",
    }),
  );
  assert.equal(reqReal.status, 200);
  const reqGhost = await app.fetch(
    request("/api/auth/forgot-password", {
      action: "request",
      username: "unknown_user",
    }),
  );
  assert.equal(reqGhost.status, 200);

  // Admin sees only the real user's request
  const teacherLogin = await app.fetch(
    request("/api/auth/login", credentials.teacher),
  );
  const teacherCookie = cookieOf(teacherLogin);
  const adminUsersRes = await app.fetch(
    request("/api/admin/users", {}, teacherCookie),
  );
  assert.equal(adminUsersRes.status, 200);
  const adminUsers = await adminUsersRes.json();
  assert.equal(adminUsers.resetRequests.length, 1);
  assert.equal(adminUsers.resetRequests[0].username, "student");

  // Admin issues one-time recovery code for student (also clears pending request)
  const studentId = adminUsers.users.find((u) => u.username === "student").id;
  const issueRes = await app.fetch(
    request(
      "/api/admin/users",
      { action: "recovery", id: studentId },
      teacherCookie,
    ),
  );
  assert.equal(issueRes.status, 200);
  const { recoveryCode } = await issueRes.json();
  assert.match(recoveryCode, /^RUSSO-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

  const afterIssue = await (
    await app.fetch(request("/api/admin/users", {}, teacherCookie))
  ).json();
  assert.equal(afterIssue.resetRequests.length, 0);

  // Wrong recovery code fails
  assert.equal(
    (
      await app.fetch(
        request("/api/auth/forgot-password", {
          action: "reset-with-code",
          username: "student",
          recoveryCode: "RUSSO-0000-0000-0000",
          password: "new-student-password",
        }),
      )
    ).status,
    401,
  );

  // Valid recovery code resets password, revokes old session, and cannot be reused
  const resetRes = await app.fetch(
    request("/api/auth/forgot-password", {
      action: "reset-with-code",
      username: "student",
      recoveryCode,
      password: "new-student-password",
    }),
  );
  assert.equal(resetRes.status, 200);
  assert.equal(
    (await app.fetch(request("/api/exams", {}, oldStudentCookie))).status,
    401,
  );
  assert.equal(
    (
      await app.fetch(
        request("/api/auth/forgot-password", {
          action: "reset-with-code",
          username: "student",
          recoveryCode,
          password: "another-password",
        }),
      )
    ).status,
    401,
  );

  // Self-service security: change password + generate personal recovery code
  const newStudentLogin = await app.fetch(
    request("/api/auth/login", {
      username: "student",
      password: "new-student-password",
    }),
  );
  assert.equal(newStudentLogin.status, 200);
  const studentCookie2 = cookieOf(newStudentLogin);
  const changeRes = await app.fetch(
    request(
      "/api/auth/security",
      {
        action: "change-password",
        currentPassword: "new-student-password",
        newPassword: "changed-student-pass",
      },
      studentCookie2,
    ),
  );
  assert.equal(changeRes.status, 200);
  const studentCookie3 = cookieOf(changeRes);
  assert.equal(
    (await app.fetch(request("/api/exams", {}, studentCookie2))).status,
    401,
  );
  assert.equal(
    (await app.fetch(request("/api/exams", {}, studentCookie3))).status,
    200,
  );

  // Advance past the 1-minute auth rate-limit window before testing master recovery
  time += 61 * 1000;

  // Without RECOVERY_KEY configured, master recovery is disabled (DB password is never accepted)
  const noKeyApp = createBackend({
    service,
    env: {},
    requireAccounts: true,
    databaseSettings: { username: "db-user", password: "db-password" },
    connect: async () => f.connection,
    now: () => time,
  });
  assert.equal(
    (
      await noKeyApp.fetch(
        request("/api/auth/forgot-password", {
          action: "reset-with-master",
          username: "teacher",
          masterKey: "db-password",
          password: "teacher-reset-pass",
        }),
      )
    ).status,
    403,
  );
  await noKeyApp.close();

  // Master recovery rejects wrong key (and DB password) and succeeds only with RECOVERY_KEY
  for (const badKey of ["wrong-master-key", "db-password"]) {
    assert.equal(
      (
        await app.fetch(
          request("/api/auth/forgot-password", {
            action: "reset-with-master",
            username: "teacher",
            masterKey: badKey,
            password: "teacher-reset-pass",
          }),
        )
      ).status,
      401,
    );
  }
  const masterReset = await app.fetch(
    request("/api/auth/forgot-password", {
      action: "reset-with-master",
      username: "teacher",
      masterKey: "test-recovery-key",
      password: "teacher-reset-pass",
    }),
  );
  assert.equal(masterReset.status, 200);
  assert.equal(
    (await app.fetch(request("/api/admin/users", {}, teacherCookie))).status,
    401,
  );
  assert.equal(
    (
      await app.fetch(
        request("/api/auth/login", {
          username: "teacher",
          password: "teacher-reset-pass",
        }),
      )
    ).status,
    200,
  );
});

test("ensureDevAdmin creates a hashed admin account when absent and leaves existing accounts untouched", async () => {
  const f = fixture();
  assert.deepEqual(await f.accounts.ensureDevAdmin("devadmin", "12345678"), {
    created: false,
  });
  await f.accounts.setup(credentials);

  const created = await f.accounts.ensureDevAdmin("devadmin", "12345678");
  assert.deepEqual(created, { created: true, username: "devadmin" });
  assert.ok(!JSON.stringify(f.rows.accounts).includes("12345678"));

  const devAdmin = await f.accounts.login({
    username: "devadmin",
    password: "12345678",
  });
  assert.equal(devAdmin.isAdmin, true);
  assert.equal(devAdmin.username, "devadmin");

  // Does not overwrite an existing user's password.
  assert.deepEqual(
    await f.accounts.ensureDevAdmin("devadmin", "other-password"),
    { created: false },
  );
  await assert.rejects(
    () =>
      f.accounts.login({
        username: "devadmin",
        password: "other-password",
      }),
    { status: 401 },
  );
});

test("createAccountStore skips temporary lockout when lockout option is false", async () => {
  const { db } = fakeDatabase();
  const accounts = createAccountStore(db, Date.now, { lockout: false });
  await accounts.initialize();
  await accounts.setup(credentials);

  for (let i = 0; i < 7; i++) {
    await assert.rejects(
      () =>
        accounts.login({
          username: credentials.student.username,
          password: "wrong-password",
        }),
      { status: 401 },
    );
  }

  const ok = await accounts.login(credentials.student);
  assert.equal(ok.username, credentials.student.username);
});

test("/api/profile persists and validates user profile info per account", async (t) => {
  const f = fixture();
  const app = f.backend();
  t.after(() => app.close());
  await f.accounts.setup(credentials);

  assert.equal((await app.fetch(request("/api/profile"))).status, 401);

  const loginRes = await app.fetch(
    request("/api/auth/login", credentials.student),
  );
  const cookie = cookieOf(loginRes);

  const initialRes = await app.fetch(
    request("/api/profile", undefined, cookie),
  );
  assert.equal(initialRes.status, 200);
  const initialData = await initialRes.json();
  assert.equal(initialData.profile.targetLevel, "A2");
  assert.equal(initialData.profile.avatarColor, "crimson");
  assert.equal(initialData.profile.avatarFrame, "none");

  const badEmail = await app.fetch(
    request("/api/profile", { email: "not-an-email" }, cookie),
  );
  assert.equal(badEmail.status, 400);

  const badFrame = await app.fetch(
    request("/api/profile", { avatarFrame: "invalid-frame" }, cookie),
  );
  assert.equal(badFrame.status, 400);

  const saveRes = await app.fetch(
    request(
      "/api/profile",
      {
        fullName: "Nguyễn Minh Anh",
        email: "anh@example.com",
        phone: "0901234567",
        targetLevel: "B2",
        studyGoal: "Thi TORFL B2",
        bio: "Ôn luyện mỗi tối.",
        avatarColor: "forest",
        avatarFrame: "gold",
      },
      cookie,
    ),
  );
  assert.equal(saveRes.status, 200);
  const saved = await saveRes.json();
  assert.equal(saved.profile.fullName, "Nguyễn Minh Anh");
  assert.equal(saved.profile.targetLevel, "B2");
  assert.equal(saved.profile.avatarColor, "forest");
  assert.equal(saved.profile.avatarFrame, "gold");

  const reloadRes = await app.fetch(request("/api/profile", undefined, cookie));
  const reloaded = await reloadRes.json();
  assert.equal(reloaded.profile.fullName, "Nguyễn Minh Anh");
  assert.equal(reloaded.profile.avatarFrame, "gold");

  for (const frame of [
    "peach",
    "lights",
    "spiderweb",
    "holly",
    "frost",
    "soviet",
  ]) {
    const res = await app.fetch(
      request("/api/profile", { avatarFrame: frame }, cookie),
    );
    assert.equal(res.status, 200);
    assert.equal((await res.json()).profile.avatarFrame, frame);
  }

  // Untrusted POST /api/profile ignores client-supplied avatarUrl and avatarPublicId
  const spoofAttempt = await app.fetch(
    request(
      "/api/profile",
      {
        avatarUrl: "https://res.cloudinary.com/evil/image/upload/v1/victim.png",
        avatarPublicId: "russo-avatars/avatar_victim",
      },
      cookie,
    ),
  );
  assert.equal(spoofAttempt.status, 200);
  const spoofProfile = (await spoofAttempt.json()).profile;
  assert.equal(spoofProfile.avatarUrl, "");
  assert.equal(spoofProfile.avatarPublicId, "");

  // Avatar upload rejects bad data URL and reports missing Cloudinary config
  const badDataUrl = await app.fetch(
    request("/api/profile/avatar", { image: "not-an-image" }, cookie),
  );
  assert.equal(badDataUrl.status, 400);

  const validPng =
    "data:image/png;base64," +
    Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]).toString("base64");
  const missingCloud = await app.fetch(
    request("/api/profile/avatar", { image: validPng }, cookie),
  );
  assert.equal(missingCloud.status, 503);
});

test("Cloudinary avatar helper signs params and uploads decoded image", async () => {
  const validPng =
    "data:image/png;base64," +
    Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]).toString("base64");
  const { buffer, mime } = decodeAvatarImage(validPng);
  assert.equal(mime, "image/png");

  const sig = signCloudinaryParams({ b: "2", a: "1" }, "secret");
  assert.equal(sig.length, 40);

  let calledUrl = "";
  const result = await uploadAvatarToCloudinary({
    buffer,
    mime,
    userId: "u-1",
    env: { CLOUDINARY_URL: "cloudinary://mykey:mysecret@mycloud" },
    now: () => 1700000000000,
    fetchImpl: async (url) => {
      calledUrl = url;
      return new Response(
        JSON.stringify({
          secure_url:
            "https://res.cloudinary.com/mycloud/image/upload/v1/russo-avatars/avatar_u-1.png",
          public_id: "russo-avatars/avatar_u-1",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
  });
  assert.equal(
    calledUrl,
    "https://api.cloudinary.com/v1_1/mycloud/image/upload",
  );
  assert.equal(
    result.url,
    "https://res.cloudinary.com/mycloud/image/upload/v1/russo-avatars/avatar_u-1.png",
  );
  assert.equal(result.publicId, "russo-avatars/avatar_u-1");

  // deleteCloudinaryAvatar derives publicId from userId instead of trusting a stored ID
  let destroyedPublicId = "";
  await deleteCloudinaryAvatar({
    userId: "u-1",
    publicId: "russo-avatars/avatar_victim",
    env: { CLOUDINARY_URL: "cloudinary://mykey:mysecret@mycloud" },
    now: () => 1700000000000,
    fetchImpl: async (url, init) => {
      assert.equal(
        url,
        "https://api.cloudinary.com/v1_1/mycloud/image/destroy",
      );
      destroyedPublicId = init.body.get("public_id");
      return new Response(JSON.stringify({ result: "ok" }), { status: 200 });
    },
  });
  assert.equal(
    destroyedPublicId,
    avatarPublicIdFor("u-1", { folder: "russo-avatars" }),
  );
});

test("initial /api/auth/setup enforces SETUP_TOKEN when configured", async (t) => {
  const f = fixture(Date.now, { SETUP_TOKEN: "secret-setup-token" });
  const app = f.backend();
  t.after(() => app.close());

  assert.equal(
    (await app.fetch(request("/api/auth/setup", credentials))).status,
    403,
  );
  assert.equal(
    (
      await app.fetch(
        request("/api/auth/setup", {
          ...credentials,
          setupToken: "wrong-token",
        }),
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await app.fetch(
        request("/api/auth/setup", {
          ...credentials,
          setupToken: "secret-setup-token",
        }),
      )
    ).status,
    200,
  );
});
