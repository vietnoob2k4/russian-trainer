import { test } from "node:test";
import assert from "node:assert/strict";
import { webcrypto } from "node:crypto";
import { createPushStore } from "../src/lib/server/notifications/push-store.mjs";
import { createVocabStore } from "../src/lib/server/vocab/vocab-store.mjs";
import { buildBlogQuiz } from "../src/lib/shared/blog-quiz.js";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createMenuStore } from "../src/lib/server/admin/menu-store.mjs";
import { createClassStore } from "../src/lib/server/classroom/class-store.mjs";
import { ownerOf } from "../src/lib/server/db/owner.mjs";
import { analyzeOffline } from "../src/lib/server/assistant/analyzer.mjs";
import { runRoleplay } from "../src/lib/server/assistant/roleplay.mjs";
import {
  fetchLinkPreview,
  isBlockedHostname,
  isPrivateIp,
  validateSafeUrl,
} from "../src/lib/server/chat/link-preview.mjs";
import { createChatStore } from "../src/lib/server/chat/chat-store.mjs";
import { groupActions } from "../src/lib/server/chat/chat-groups.mjs";
import { settingActions } from "../src/lib/server/chat/chat-settings.mjs";
import {
  decryptIdentityBackup,
  encryptIdentityBackup,
  getOrCreateIdentity,
} from "../src/lib/client/e2ee.js";
import { fakeDatabase } from "./helpers/fake-database.mjs";

if (!globalThis.crypto) {
  Object.defineProperty(globalThis, "crypto", { value: webcrypto });
}

test("push store saves subscriptions, sends payloads, and cleans up 410 expired devices", async () => {
  const { db } = fakeDatabase();
  const sent = [];
  const push = createPushStore(db, {
    now: () => 1000,
    sender: async (sub, payload) => {
      if (sub.endpoint.includes("expired")) {
        const err = new Error("Gone");
        err.statusCode = 410;
        throw err;
      }
      sent.push({ endpoint: sub.endpoint, payload: JSON.parse(payload) });
    },
  });
  await push.initialize();

  await push.upsert("u1", {
    endpoint: "https://push.example.com/ok-1",
    keys: { p256dh: "B".repeat(32), auth: "A".repeat(16) },
  });
  await push.upsert("u1", {
    endpoint: "https://push.example.com/expired-1",
    keys: { p256dh: "C".repeat(32), auth: "D".repeat(16) },
  });
  assert.equal(await push.hasSubscription("u1"), true);

  const count = await push.sendToUsers(["u1"], {
    title: "Nhắc ôn từ vựng",
    body: "5 từ đến hạn",
    url: "/vocab",
  });
  assert.equal(count, 1);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].payload.url, "/vocab");

  const remaining = await db
    .collection("push_subscriptions")
    .countDocuments({});
  assert.equal(remaining, 1);

  await push.remove("u1", "https://push.example.com/ok-1");
  assert.equal(await push.hasSubscription("u1"), false);
});

test("vocab store exports Anki CSV, imports CSV/TSV/JSON with stress-insensitive dedup, and reports due counts", async () => {
  const { db } = fakeDatabase();
  const t0 = Date.parse("2026-12-25T05:00:00Z");
  const vocab = createVocabStore(db, () => t0);
  await vocab.initialize();

  const user = { id: "learner-1", username: "minh" };
  await vocab.manage(user, {
    action: "add",
    word: "приве́т",
    meaning: "xin chào",
    level: "A1",
  });

  const csvIn = [
    "word,meaning,phonetic,example,level",
    "привет,trùng không dấu,/privet/,,A1",
    "спаси́бо,cảm ơn,/spasiba/,Спасибо большое!,A1",
    'библиоте́ка,"thư viện, nơi đọc sách",/biblia/,Я в библиотеке.,A2',
  ].join("\n");

  const imp = await vocab.manage(user, { action: "import", text: csvIn });
  assert.equal(imp.imported, 2);
  assert.equal(imp.skipped, 1);

  const impJson = await vocab.manage(user, {
    action: "import",
    text: JSON.stringify([
      { word: "кни́га", meaning: "quyển sách", level: "A1" },
    ]),
  });
  assert.equal(impJson.imported, 1);

  const exp = await vocab.manage(user, { action: "export" });
  assert.equal(exp.count, 4);
  assert.ok(exp.csv.startsWith("\uFEFFword,meaning,"));
  assert.ok(exp.csv.includes("библиоте́ка"));

  const dueMap = await vocab.dueCountsByUser(t0);
  assert.equal(dueMap.get("learner-1"), 4);
});

test("buildBlogQuiz generates deterministic 4-question quizzes matching article metadata", () => {
  const post = { slug: "test-a2-cases", level: "A2", category: "grammar" };
  const q1 = buildBlogQuiz(post, 4);
  const q2 = buildBlogQuiz(post, 4);
  assert.equal(q1.length, 4);
  assert.deepEqual(q1, q2);
  for (const item of q1) {
    assert.equal(item.options.length, 4);
    assert.ok(item.options.some((o) => o.word === item.answer));
  }
});

test("admin store supports bulk CSV/JSON exam import and validates MP3/WAV/OGG audio upload", async () => {
  const { db } = fakeDatabase();
  const admin = createAdminStore(db, () => Date.parse("2026-12-25T05:00:00Z"));
  await admin.initialize();

  const csv = [
    "type,prompt,options,answer,hint,explanation",
    'choice,"Привет — nghĩa là gì?",xin chào|tạm biệt|cảm ơn,xin chào,Chào thân mật,Từ chào cơ bản',
    'cloze,"Hoàn thành: До́брое ___!",,утро,Buổi sáng,Доброе утро!',
  ].join("\n");

  const imported = await admin.exams({
    action: "import",
    title: "Đề nhập CSV",
    level: "A1",
    text: csv,
  });
  assert.equal(imported.imported, 2);
  assert.equal(imported.skipped, 0);
  assert.ok(imported.examId);

  // Valid minimal MP3 header (ID3 + padding)
  const fakeMp3 = Buffer.concat([
    Buffer.from("ID3\x03\x00\x00\x00\x00\x00\x00"),
    Buffer.alloc(32, 0xaa),
  ]);
  const uploaded = await admin.questions({
    action: "upload-audio",
    data: `data:audio/mpeg;base64,${fakeMp3.toString("base64")}`,
    questionId: imported.questionIds[0],
  });
  assert.match(uploaded.audioId, /^audio-[a-f0-9]{64}$/);
  assert.equal(uploaded.mime, "audio/mpeg");
  assert.ok(uploaded.linkedQuestionId);

  const asset = await db
    .collection("assets")
    .findOne({ _id: uploaded.audioId });
  assert.equal(asset.mime, "audio/mpeg");

  // Reject spoofed/non-audio bytes
  await assert.rejects(
    () =>
      admin.questions({
        action: "upload-audio",
        data: `data:audio/mpeg;base64,${Buffer.from("not-an-audio-file-at-all").toString("base64")}`,
      }),
    /MP3, WAV hoặc OGG/,
  );

  // Reject > 2 MB audio
  const oversized = Buffer.concat([
    Buffer.from("ID3\x03\x00\x00\x00\x00\x00\x00"),
    Buffer.alloc(2 * 1024 * 1024 + 10),
  ]);
  await assert.rejects(
    () =>
      admin.questions({
        action: "upload-audio",
        data: oversized.toString("base64"),
      }),
    /2 MB/,
  );
});

test("class store computes weekly report and respects leaderboardVisible toggle", async () => {
  const { db } = fakeDatabase();
  const t0 = Date.parse("2026-12-25T10:00:00Z");
  const users = [
    { id: "t1", username: "teacher", roles: [{ code: "teacher" }] },
    { id: "s1", username: "an", roles: [{ code: "student" }] },
    { id: "s2", username: "binh", roles: [{ code: "student" }] },
  ];
  const store = createClassStore(db, () => t0);
  await store.initialize();

  const created = await store.manage(
    {
      action: "create",
      name: "A1 Buổi sáng",
      level: "A1",
      studentIds: ["s1", "s2"],
      leaderboardVisible: true,
    },
    users[0],
    users,
  );
  const classId = created.classroom.id;

  await db.collection("attempts").insertMany([
    {
      _id: "att1",
      owner: ownerOf("s1"),
      exam: { examId: "e1" },
      result: { score: 90 },
      completedAt: new Date(t0 - 86400000),
    },
    {
      _id: "att2",
      owner: ownerOf("s1"),
      exam: { examId: "e2" },
      result: { score: 80 },
      completedAt: new Date(t0 - 2 * 86400000),
    },
    {
      _id: "att3",
      owner: ownerOf("s2"),
      exam: { examId: "e1" },
      result: { score: 70 },
      completedAt: new Date(t0 - 15 * 86400000),
    },
  ]);

  const report = await store.manage(
    { action: "report", id: classId },
    users[0],
    users,
  );
  assert.equal(report.active7d, 1);
  assert.equal(report.active30d, 2);
  assert.equal(report.attempts7d, 2);
  assert.equal(report.avgScore7d, 85);
  assert.equal(report.leaderboard[0].studentId, "s1");

  const studentView = await store.listForStudent(users[1]);
  assert.equal(studentView.leaderboards.length, 1);
  assert.equal(studentView.leaderboards[0].rows[0].attempts, 2);

  await store.manage(
    {
      action: "update",
      id: classId,
      leaderboardVisible: false,
    },
    users[0],
    users,
  );
  const hiddenView = await store.listForStudent(users[1]);
  assert.equal(hiddenView.leaderboards.length, 0);
});

test("Masha offline analyzer detects Russian prepositions/verbs and roleplay returns guided replies", async () => {
  const analysis = analyzeOffline("Я читаю интересную книгу в библиотеке");
  assert.equal(analysis.engine, "offline");
  assert.ok(
    analysis.tokens.some((t) => t.word === "в" && t.role === "Giới từ"),
  );

  const opener = await runRoleplay({ scenarioId: "cafe", text: "" });
  assert.equal(opener.scenario, "cafe");
  assert.ok(opener.reply.length > 0);
  assert.ok(opener.hints.length > 0);

  const reply = await runRoleplay({
    scenarioId: "cafe",
    text: "Один кофе, пожалуйста",
  });
  assert.match(reply.reply, /вы́бор|Горя́чий/i);
});

test("E2EE PIN backup encrypts identity client-side, rejects wrong PIN, and restores cleanly", async () => {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, v),
  };
  try {
    const id = await getOrCreateIdentity("u-backup");
    const backup = await encryptIdentityBackup("u-backup", "123456");
    assert.equal(backup.v, 1);
    assert.ok(backup.salt && backup.iv && backup.ct);

    // Wipe device key and verify wrong PIN fails
    mem.clear();
    await assert.rejects(
      () => decryptIdentityBackup("u-backup", backup, "000000"),
      /PIN không đúng/,
    );

    const restored = await decryptIdentityBackup("u-backup", backup, "123456");
    assert.equal(restored.keyId, id.keyId);
    assert.deepEqual(restored.publicJwk, id.publicJwk);

    // Server stores backup blob only
    const { db } = fakeDatabase();
    const chat = createChatStore(db, () => 1000);
    await chat.initialize();
    const ctx = { connection: { chat }, user: { id: "u-backup" } };
    const saved = await settingActions["e2ee-backup-save"](ctx, { backup });
    assert.equal(saved.saved, true);
    const loaded = await settingActions["e2ee-backup-load"](ctx);
    assert.equal(loaded.backup.ct, backup.ct);
  } finally {
    delete globalThis.localStorage;
  }
});

test("link preview strictly blocks SSRF targets and parses safe HTML metadata", async () => {
  assert.equal(isPrivateIp("127.0.0.1"), true);
  assert.equal(isPrivateIp("10.0.0.5"), true);
  assert.equal(isPrivateIp("169.254.169.254"), true);
  assert.equal(isPrivateIp("192.168.1.1"), true);
  assert.equal(isPrivateIp("::1"), true);
  assert.equal(isPrivateIp("93.184.216.34"), false);
  assert.equal(isBlockedHostname("localhost"), true);
  assert.equal(isBlockedHostname("metadata.google.internal"), true);

  assert.equal(await validateSafeUrl("http://127.0.0.1:8080/secret"), null);
  assert.equal(
    await validateSafeUrl("https://evil.example/test", async () => [
      { address: "10.0.0.1" },
    ]),
    null,
  );
  assert.equal(await validateSafeUrl("file:///etc/passwd"), null);

  const preview = await fetchLinkPreview("https://example.org/russo", {
    resolver: async () => [{ address: "93.184.216.34" }],
    fetchImpl: async () =>
      new Response(
        `<html><head><title>Russo</title><meta property="og:description" content="Học tiếng Nga &amp; ôn tập"></head></html>`,
        {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8" },
        },
      ),
  });
  assert.equal(preview.title, "Russo");
  assert.equal(preview.description, "Học tiếng Nga & ôn tập");
  assert.equal(preview.host, "example.org");
});

test("group invite links create, rotate, allow joining, and stop working when disabled", async () => {
  const { db } = fakeDatabase();
  const chat = createChatStore(db, () => Date.parse("2026-12-25T10:00:00Z"));
  await chat.initialize();
  const admin = { id: "u1", username: "admin", isAdmin: true };
  const newcomer = { id: "u2", username: "lan", permissions: ["CHAT_USE"] };
  const users = [admin, newcomer];
  const group = await chat.createGroup(admin, [], "Nhóm học A1");
  const hub = { send() {} };

  const ctxFor = (user) => ({
    user,
    hub,
    now: () => Date.parse("2026-12-25T10:00:00Z"),
    limited: () => false,
    connection: { chat, accounts: { listUsers: async () => users } },
  });

  const created = await groupActions["group-invite"](ctxFor(admin), {
    with: group._id,
    mode: "create",
  });
  assert.ok(created.inviteCode.length >= 12);

  const joined = await groupActions["group-join"](ctxFor(newcomer), {
    code: created.inviteCode,
  });
  assert.equal(joined.id, group._id);
  assert.equal(joined.alreadyMember, false);

  const rotated = await groupActions["group-invite"](ctxFor(admin), {
    with: group._id,
    mode: "rotate",
  });
  assert.notEqual(rotated.inviteCode, created.inviteCode);

  await groupActions["group-invite"](ctxFor(admin), {
    with: group._id,
    mode: "disable",
  });
  await assert.rejects(
    () =>
      groupActions["group-join"](ctxFor(newcomer), {
        code: rotated.inviteCode,
      }),
    /hết hạn|không tồn tại/,
  );
});

test("menu store seeds and exposes all Phase 4 menu entries without order collisions", async () => {
  const { db } = fakeDatabase();
  const menu = createMenuStore(db, () => Date.parse("2026-12-25T10:00:00Z"));
  await menu.initialize();

  const learner = { id: "u-learn", permissions: ["CHAT_USE"] };
  const learnerMenu = await menu.getMenuForUser(learner);
  const learnerUrls = learnerMenu.modules.flatMap((m) =>
    m.operations.map((o) => o.url),
  );
  assert.ok(learnerUrls.includes("/vocab"));
  assert.ok(learnerUrls.includes("/vocab?tab=drills"));
  assert.ok(learnerUrls.includes("/notifications"));
  assert.ok(learnerUrls.includes("/?tab=community"));

  const learningMod = learnerMenu.modules.find((m) => m.code === "LEARNING");
  const orders = learningMod.operations.map((o) => o.order);
  assert.equal(new Set(orders).size, orders.length);

  const admin = {
    id: "u-admin",
    isAdmin: true,
    permissions: ["EXAM_VIEW", "EXAM_MANAGE", "QUESTION_VIEW", "CHAT_USE"],
  };
  const adminMenu = await menu.getMenuForUser(admin);
  const adminUrls = adminMenu.modules.flatMap((m) =>
    m.operations.map((o) => o.url),
  );
  assert.ok(adminUrls.includes("/admin/exercises?tab=import"));
  assert.ok(adminUrls.includes("/admin/exercises?tab=audio"));
  assert.ok(adminUrls.includes("/notifications"));
});
