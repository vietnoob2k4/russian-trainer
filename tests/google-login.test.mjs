import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createActivityStore } from "../src/lib/server/activity/activity-store.mjs";
import { createProfileStore } from "../src/lib/server/auth/profile-store.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const ORIGIN = "http://127.0.0.1:4173";
const CLIENT = {
  GOOGLE_CLIENT_ID: "client-id",
  GOOGLE_CLIENT_SECRET: "client-secret",
};
const LAN = {
  sub: "google-1",
  email: "Lan.Nguyen@gmail.com",
  email_verified: true,
  name: "Nguyễn Lan",
};

/** A browser with a cookie jar, a Russo with two accounts, and a fake Google. */
async function fixture(t, { env = CLIENT } = {}) {
  const clock = { time: Date.now() };
  const now = () => clock.time;
  const { db, rows } = fakeDatabase();
  const accounts = createAccountStore(db, now);
  const profile = createProfileStore(db, now);
  await accounts.setup({
    teacher: { username: "teacher", password: "test-teacher-password" },
    student: { username: "student", password: "test-student-password" },
  });
  const backend = createBackend({
    service: {},
    env,
    requireAccounts: true,
    databaseSettings: { username: "db-user", password: "db-password" },
    connect: async () => ({
      accounts,
      profile,
      activity: createActivityStore(db, now),
      close: async () => {},
    }),
    now,
  });

  const jar = new Map();
  async function visit(path, body) {
    const response = await backend.fetch(
      // Next.js reports localhost here whatever address the visitor typed.
      new Request(`http://localhost:4173${path}`, {
        method: body ? "POST" : "GET",
        headers: {
          host: "127.0.0.1:4173",
          cookie: [...jar].map((pair) => pair.join("=")).join("; "),
          ...(body
            ? { origin: ORIGIN, "Content-Type": "application/json" }
            : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }),
    );
    for (const cookie of response.headers.getSetCookie()) {
      const [, name, value] = cookie.match(/^([^=]+)=([^;]*)/);
      if (value) jar.set(name, value);
      else jar.delete(name);
    }
    return response;
  }

  const google = { claims: {}, response: null, requests: [] };
  t.mock.method(globalThis, "fetch", async (url, { body }) => {
    google.requests.push({ url, body: Object.fromEntries(body) });
    if (google.response) return google.response;
    const payload = Buffer.from(JSON.stringify(google.claims));
    return Response.json({ id_token: `x.${payload.toString("base64url")}.x` });
  });

  /** Goes to Google and comes back as `person`; returns where that ends. */
  async function signIn(person, { path = "/api/auth/google", claims } = {}) {
    const start = await visit(path);
    const asked = new URL(start.headers.get("location"), ORIGIN).searchParams;
    google.claims = {
      iss: "https://accounts.google.com",
      aud: CLIENT.GOOGLE_CLIENT_ID,
      exp: clock.time / 1000 + 3600,
      nonce: asked.get("nonce"),
      ...person,
      ...claims,
    };
    const response = await visit(
      `/api/auth/google/callback?code=the-code&state=${asked.get("state")}`,
    );
    return { asked, response, location: response.headers.get("location") };
  }
  const status = async () => (await visit("/api/status")).json();
  const users = () => rows.accounts[0].users;
  const settled = backend.activitySettled;
  return {
    accounts,
    clock,
    google,
    jar,
    rows,
    settled,
    signIn,
    status,
    users,
    visit,
  };
}

test("the first Google sign-in creates a student, the next one finds it", async (t) => {
  const f = await fixture(t);
  assert.equal((await f.status()).google, true);

  const { asked, response, location } = await f.signIn(LAN);
  assert.equal(asked.get("redirect_uri"), `${ORIGIN}/api/auth/google/callback`);
  const [{ url, body }] = f.google.requests;
  assert.equal(url, "https://oauth2.googleapis.com/token");
  assert.equal(body.redirect_uri, asked.get("redirect_uri"));
  assert.equal(
    createHash("sha256").update(body.code_verifier).digest("base64url"),
    asked.get("code_challenge"),
  );
  assert.equal(response.status, 302);
  assert.ok(!location.includes("google="), location);
  assert.deepEqual([...f.jar.keys()], ["russo.account"]);

  const { user } = await f.status();
  assert.equal(user.username, "lan.nguyen");
  assert.deepEqual(
    user.roles.map((role) => role.code),
    ["student"],
  );
  assert.equal(user.isAdmin, false);
  assert.equal(user.passwordless, true);
  assert.equal(user.googleEmail, LAN.email);
  assert.equal(f.users().length, 3);
  const saved = f.rows.user_profiles;
  assert.equal(saved[0].fullName, LAN.name);

  await f.visit("/api/auth/logout", {});
  await f.signIn({ ...LAN, email: "new-address@gmail.com" });
  assert.equal((await f.status()).user.id, user.id);
  assert.equal(f.users().length, 3);
});

test("signing in with Google and linking it are in the activity log", async (t) => {
  const f = await fixture(t);
  await f.signIn(LAN);
  await f.visit("/api/auth/logout", {});
  await f.signIn(LAN);
  await f.visit("/api/auth/logout", {});
  await f.visit("/api/auth/login", {
    username: "student",
    password: "test-student-password",
  });
  await f.signIn(
    { ...LAN, sub: "google-2" },
    { path: "/api/auth/google?link=1" },
  );
  await f.settled();
  const [lan, student] = ["lan.nguyen", "student"].map(
    (name) => f.users().find((user) => user.username === name).id,
  );
  assert.deepEqual(
    f.rows.activity_log.map(({ userId, kind }) => [userId, kind]),
    [
      [lan, "register"],
      [lan, "logout"],
      [lan, "login-google"],
      [lan, "logout"],
      [student, "login"],
      [student, "google-link"],
    ],
  );
});

test("a matching email or username never opens somebody else's account", async (t) => {
  const f = await fixture(t);
  await f.signIn({ ...LAN, email: "teacher@gmail.com" });
  const { user } = await f.status();
  assert.equal(user.username, "teacher2");
  assert.equal(user.isAdmin, false);
  await f.visit("/api/auth/logout", {});
  await f.signIn({ sub: "google-2", email: "й@example.com" });
  assert.equal((await f.status()).user.username, "hocvien");
});

test("answers that do not belong to this sign-in are refused", async (t) => {
  const f = await fixture(t);
  t.mock.method(console, "error", () => {});
  for (const claims of [
    { aud: "another-app" },
    { iss: "https://evil.example" },
    { nonce: "another" },
    { exp: f.clock.time / 1000 - 1 },
    { sub: "" },
  ])
    assert.equal(
      (await f.signIn(LAN, { claims })).location,
      "/login?google=failed",
      JSON.stringify(claims),
    );
  f.google.response = Response.json(
    { error: "invalid_grant" },
    { status: 400 },
  );
  assert.equal((await f.signIn(LAN)).location, "/login?google=failed");
  f.google.response = null;

  const asked = f.google.requests.length;
  const back = async (query) =>
    (await f.visit(`/api/auth/google/callback?${query}`)).headers.get(
      "location",
    );
  assert.equal(await back("code=x&state=x"), "/login?google=expired");
  await f.visit("/api/auth/google");
  assert.equal(await back("code=x&state=x"), "/login?google=expired");

  const begin = async () =>
    new URL(
      (await f.visit("/api/auth/google")).headers.get("location"),
    ).searchParams.get("state");
  let state = await begin();
  f.jar.set("russo.google", `${f.jar.get("russo.google")}x`);
  assert.equal(await back(`code=x&state=${state}`), "/login?google=expired");
  state = await begin();
  f.clock.time += 11 * 60 * 1000;
  assert.equal(await back(`code=x&state=${state}`), "/login?google=expired");
  state = await begin();
  assert.equal(
    await back(`error=access_denied&state=${state}`),
    "/login?google=cancelled",
  );
  assert.equal(f.google.requests.length, asked);
  assert.equal(f.users().length, 2);
  assert.equal(f.jar.has("russo.account"), false);
});

test("a disabled account stays shut and a full app takes nobody new", async (t) => {
  const f = await fixture(t);
  await f.signIn(LAN);
  await f.visit("/api/auth/logout", {});
  f.users().find((u) => u.google).disabled = true;
  assert.equal((await f.signIn(LAN)).location, "/login?google=disabled");
  while (f.users().length < 200)
    f.users().push({ id: `u${f.users().length}`, username: "x" });
  assert.equal(
    (await f.signIn({ ...LAN, sub: "google-2" })).location,
    "/login?google=full",
  );
  assert.equal(f.users().length, 200);
});

test("an existing account can link Google, use it and unlink it", async (t) => {
  const f = await fixture(t);
  const link = { path: "/api/auth/google?link=1" };
  assert.equal(
    (await f.visit(link.path)).headers.get("location"),
    "/login?google=expired",
  );

  await f.signIn(LAN);
  await f.visit("/api/auth/logout", {});
  const password = { username: "teacher", password: "test-teacher-password" };
  await f.visit("/api/auth/login", password);
  assert.equal((await f.signIn(LAN, link)).location, "/profile?google=taken");
  const teacher = { sub: "google-2", email: "thay@gmail.com" };
  assert.equal(
    (await f.signIn(teacher, link)).location,
    "/profile?google=linked",
  );
  assert.equal((await f.status()).user.googleEmail, teacher.email);

  await f.visit("/api/auth/logout", {});
  await f.signIn(teacher);
  assert.equal((await f.status()).user.username, "teacher");

  await f.visit("/api/auth/security", { action: "unlink-google" });
  assert.equal((await f.status()).user.googleEmail, undefined);
});

test("signing out while at Google cancels the link", async (t) => {
  const f = await fixture(t);
  await f.visit("/api/auth/login", {
    username: "student",
    password: "test-student-password",
  });
  const start = await f.visit("/api/auth/google?link=1");
  const asked = new URL(start.headers.get("location")).searchParams;
  await f.visit("/api/auth/logout", {});
  f.google.claims = {
    iss: "accounts.google.com",
    aud: CLIENT.GOOGLE_CLIENT_ID,
    exp: f.clock.time / 1000 + 60,
    nonce: asked.get("nonce"),
    ...LAN,
  };
  const response = await f.visit(
    `/api/auth/google/callback?code=x&state=${asked.get("state")}`,
  );
  assert.equal(response.headers.get("location"), "/profile?google=expired");
  assert.ok(f.users().every((u) => !u.google));
});

test("a Google account sets its first password without a current one", async (t) => {
  const f = await fixture(t);
  await f.signIn(LAN);
  const security = (body) => f.visit("/api/auth/security", body);
  assert.equal((await security({ action: "unlink-google" })).status, 409);
  const change = {
    action: "change-password",
    newPassword: "a-first-password",
  };
  assert.equal((await security(change)).status, 200);
  assert.equal((await f.status()).user.passwordless, undefined);
  assert.equal((await security(change)).status, 401);
  assert.equal((await security({ action: "unlink-google" })).status, 200);
  await f.visit("/api/auth/logout", {});
  const login = await f.visit("/api/auth/login", {
    username: "lan.nguyen",
    password: "a-first-password",
  });
  assert.equal(login.status, 200);
});

test("without Google keys the button and the route stay off", async (t) => {
  const f = await fixture(t, { env: {} });
  assert.equal((await f.status()).google, false);
  const response = await f.visit("/api/auth/google");
  assert.equal(response.headers.get("location"), "/login?google=failed");
});
