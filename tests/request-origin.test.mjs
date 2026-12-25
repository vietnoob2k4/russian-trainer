import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { hasSameOrigin } from "../src/lib/server/http/request-origin.mjs";
import { clientAddress } from "../src/lib/server/http/client-address.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import service from "../src/lib/server/exam/exam-service.mjs";

function nextRequest(host, origin, extra = {}) {
  return new NextRequest(`http://${host}/api/exams`, {
    method: "POST",
    headers: { host, origin, "Content-Type": "application/json", ...extra },
    body: '{"offset":0}',
  });
}
test("actual NextRequest loopback normalization preserves same-origin requests on all supported local hosts", async () => {
  const backend = createBackend({
    service,
    env: {},
    databaseSettings: { username: "test", password: "test" },
    connect: async () => ({
      store: { listExams: async () => ({ exams: [], hasMore: false }) },
      close: async () => {},
    }),
  });
  try {
    for (const host of ["127.0.0.1:4173", "localhost:4173", "[::1]:4173"]) {
      const request = nextRequest(host, "http://" + host);
      assert.equal(new URL(request.url).hostname, "localhost");
      assert.equal(hasSameOrigin(request), true);
      const response = await backend.fetch(request);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { exams: [], hasMore: false });
    }
  } finally {
    await backend.close();
  }
});
test("different origins, aliases, ports and forged forwarding headers remain forbidden", async () => {
  const backend = createBackend({
    service,
    env: {},
    connect: () => {
      throw Error("Should not connect");
    },
  });
  try {
    for (const origin of [
      "https://evil.example",
      "http://localhost:4173",
      "http://127.0.0.1:4174",
      "https://127.0.0.1:4173",
      "null",
    ]) {
      const request = nextRequest("127.0.0.1:4173", origin, {
        "x-forwarded-host": "evil.example",
      });
      assert.equal(hasSameOrigin(request), false);
      assert.equal((await backend.fetch(request)).status, 403);
      assert.equal(
        (await service.fetch(nextRequest("127.0.0.1:4173", origin))).status,
        403,
      );
    }
    const malformed = new Request("http://localhost:4173/api/exams", {
      headers: {
        host: "localhost:4173@evil.example",
        origin: "http://evil.example",
      },
    });
    assert.equal(hasSameOrigin(malformed), false);
  } finally {
    await backend.close();
  }
});
test("ordinary same-origin hosts and server requests without Origin keep their behavior", () => {
  assert.equal(
    hasSameOrigin(
      new Request("https://russo.example/api/exams", {
        headers: { host: "russo.example", origin: "https://russo.example" },
      }),
    ),
    true,
  );
  assert.equal(
    hasSameOrigin(new Request("http://localhost:4173/api/exams")),
    true,
  );
  assert.equal(
    hasSameOrigin(
      new Request("http://localhost:4173/api/exams", {
        headers: { origin: "https://evil.example" },
      }),
    ),
    false,
  );
  assert.equal(
    hasSameOrigin(
      new Request("http://russian-trainer.onrender.com/api/auth/login", {
        headers: {
          host: "russian-trainer.onrender.com",
          origin: "https://russian-trainer.onrender.com",
        },
      }),
      { RENDER_EXTERNAL_URL: "https://russian-trainer.onrender.com" },
    ),
    true,
  );
  assert.equal(
    hasSameOrigin(
      new Request("http://russian-trainer.onrender.com/api/auth/login", {
        headers: {
          host: "russian-trainer.onrender.com",
          origin: "https://evil.example",
        },
      }),
      { RENDER_EXTERNAL_URL: "https://russian-trainer.onrender.com" },
    ),
    false,
  );
});

test("clientAddress uses the rightmost trusted proxy hop and ignores spoofed leftmost entries", () => {
  const forged = new Request("http://localhost:4173/api/auth/login", {
    headers: { "x-forwarded-for": "1.2.3.4, 198.51.100.42" },
  });
  assert.equal(clientAddress(forged, {}), "198.51.100.42");
  assert.equal(clientAddress(forged, { TRUSTED_PROXY_HOPS: "2" }), "1.2.3.4");
  const direct = new Request("http://localhost:4173/api/auth/login", {
    headers: { "x-real-ip": "203.0.113.9" },
  });
  assert.equal(clientAddress(direct, {}), "203.0.113.9");
  assert.equal(
    clientAddress(new Request("http://localhost:4173/api/auth/login"), {}),
    "local",
  );
});
