import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { loadAppSettings } from "../src/lib/server/config/app-settings.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";

const request = (pathname, body) =>
  new Request("http://localhost:4173" + pathname, {
    ...(body === undefined
      ? {}
      : { method: "POST", body: JSON.stringify(body) }),
  });
test("project settings load only the MongoDB credentials and sanitize missing or malformed configuration", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "russo-settings-"));
  try {
    assert.match(loadAppSettings(root).configurationError, /Chưa có/);
    await writeFile(
      path.join(root, "appsettings.local.json"),
      '{"Password":"private-value",',
    );
    assert.equal(
      JSON.stringify(loadAppSettings(root)).includes("private-value"),
      false,
    );
    await writeFile(
      path.join(root, "appsettings.local.json"),
      JSON.stringify({
        MongoDB: { Username: " learner ", Password: "private-value" },
      }),
    );
    assert.deepEqual(loadAppSettings(root, {}), {
      username: "learner",
      password: "private-value",
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test("project settings fall back to MongoDB environment variables when appsettings.local.json is absent", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "russo-env-settings-"));
  try {
    assert.deepEqual(
      loadAppSettings(root, {
        MONGODB_USERNAME: " render_user ",
        MONGODB_PASSWORD: "render-secret",
      }),
      {
        username: "render_user",
        password: "render-secret",
      },
    );
    assert.match(
      loadAppSettings(root, { MONGODB_USERNAME: "only_user" })
        .configurationError,
      /Chưa có/,
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
test("configured connections are shared, automatic, survive session expiry, and never expose credentials", async () => {
  let connections = 0,
    closed = 0;
  const store = { marker: "shared" };
  const backend = createBackend({
    env: {},
    databaseSettings: { username: "learner", password: "private-value" },
    connect: async (username, password) => {
      assert.equal(username, "learner");
      assert.equal(password, "private-value");
      connections++;
      return {
        store,
        close: async () => {
          closed++;
        },
      };
    },
    service: {
      fetch(request, env) {
        assert.equal(env.EXAM_STORE, store);
        assert.equal("password" in env, false);
        return Response.json({ ok: true });
      },
    },
  });
  try {
    const statuses = await Promise.all(
      Array.from({ length: 5 }, () => backend.fetch(request("/api/status"))),
    );
    for (const response of statuses) {
      const data = await response.json();
      assert.equal(data.dbManaged, true);
      assert.equal(data.dbConnected, true);
      assert.equal(JSON.stringify(data).includes("private-value"), false);
      assert.equal(response.headers.has("set-cookie"), false);
    }
    assert.equal(connections, 1);
    assert.equal((await backend.fetch(request("/api/exams", {}))).status, 200);
    assert.equal(
      (await backend.fetch(request("/api/db/connect", {}))).status,
      200,
    );
    assert.equal(
      (await backend.fetch(request("/api/db/disconnect", {}))).status,
      409,
    );
    assert.equal(connections, 1);
  } finally {
    await backend.close();
  }
  assert.equal(closed, 1);
});
test("configured failures are sanitized and retry succeeds without submitting credentials from the browser", async () => {
  let fails = true,
    calls = 0;
  const backend = createBackend({
    env: {},
    databaseSettings: { username: "learner", password: "private-value" },
    connect: async () => {
      calls++;
      if (fails) throw Error("private-value");
      return { store: {}, close: async () => {} };
    },
    service: { fetch: () => Response.json({}) },
  });
  try {
    const data = await (await backend.fetch(request("/api/status"))).json();
    assert.equal(data.dbConnected, false);
    assert.equal(data.dbConfigured, true);
    assert.equal(JSON.stringify(data).includes("private-value"), false);
    await backend.fetch(request("/api/status"));
    assert.equal(calls, 1);
    fails = false;
    assert.equal(
      (await backend.fetch(request("/api/db/connect", {}))).status,
      200,
    );
    assert.equal(calls, 2);
  } finally {
    await backend.close();
  }
});
test("missing project settings reports configuration error without falling back to browser credentials", async () => {
  let called = false;
  const backend = createBackend({
    env: {},
    databaseSettings: { configurationError: "Chưa có appsettings.local.json." },
    connect: async () => {
      called = true;
    },
    service: { fetch: () => Response.json({}) },
  });
  try {
    const response = await backend.fetch(
      request("/api/db/connect", { username: "ignored", password: "ignored" }),
    );
    assert.equal(response.status, 503);
    assert.equal(called, false);
    const data = await (await backend.fetch(request("/api/status"))).json();
    assert.equal(data.dbManaged, true);
    assert.equal(data.dbConfigured, false);
  } finally {
    await backend.close();
  }
});
