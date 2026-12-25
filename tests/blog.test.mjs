import { test } from "node:test";
import assert from "node:assert/strict";
import { createBlogStore } from "../src/lib/server/blog/blog-store.mjs";
import { createFeedbackStore } from "../src/lib/server/blog/feedback-store.mjs";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import {
  getSeedBlogDocuments,
  resolveBlogPost,
} from "../src/lib/shared/blog-seed-catalog.js";
import { DAILY_VOCAB } from "../src/lib/shared/blog-daily-vocab.js";
import {
  THEME_VOCAB,
  themeVocabFor,
} from "../src/lib/shared/blog-theme-vocab.js";
import { fakeDatabase } from "./helpers/fake-database.mjs";

test("blog seed catalog contains at least 30 bilingual articles with unique slugs", () => {
  const docs = getSeedBlogDocuments();
  assert.ok(docs.length >= 30);
  const slugs = new Set(docs.map((d) => d.slug));
  assert.equal(slugs.size, docs.length);
  for (const doc of docs) {
    assert.ok(doc.titleVi && doc.titleRu);
    assert.ok(doc.excerptVi && doc.excerptRu);
    assert.ok(doc.sectionsVi.length >= 1);
    assert.ok(doc.sectionsRu.length >= 1);
    const vi = resolveBlogPost(doc, "vi-ru");
    const ru = resolveBlogPost(doc, "ru");
    assert.equal(vi.title, doc.titleVi);
    assert.equal(ru.title, doc.titleRu);
  }
});

test("createBlogStore seeds on initialize, lists/filters by category & level, and supports CRUD", async () => {
  const fake = fakeDatabase();
  const store = createBlogStore(fake.db);
  await store.initialize({ autoSeed: true });
  const initialCount = fake.rows.blog_posts.length;
  assert.ok(initialCount >= 30);

  // Idempotent re-seed inserts 0 duplicates
  const reseed = await store.upsertSeed();
  assert.equal(reseed.inserted, 0);
  assert.equal(reseed.total, initialCount);

  const grammarList = await store.listPublic({
    category: "grammar",
    limit: 50,
  });
  assert.ok(grammarList.posts.length >= 10);
  assert.ok(grammarList.posts.every((p) => p.category === "grammar"));
  assert.equal(grammarList.categoryCounts.all, initialCount);

  const created = await store.createPost({
    titleVi: "Bài viết thử nghiệm về trợ từ же",
    titleRu: "Тестовая статья о частице «же»",
    excerptVi: "Tóm tắt ngắn.",
    excerptRu: "Короткое описание.",
    category: "grammar",
    level: "B1",
    previewRu: "Где же он?",
    sectionsVi: [{ heading: "1. Ý nghĩa", paragraphs: ["Nhấn mạnh câu hỏi."] }],
    sectionsRu: [{ heading: "1. Значение", paragraphs: ["Усиление вопроса."] }],
  });
  assert.ok(created.slug);
  assert.ok(await store.getBySlug(created.slug));

  // Hide post -> public getBySlug returns null, includeUnpublished returns post
  await store.updatePost(created.slug, { published: false });
  assert.equal(await store.getBySlug(created.slug), null);
  assert.ok(await store.getBySlug(created.slug, { includeUnpublished: true }));

  await store.deletePost(created.slug);
  assert.equal(
    await store.getBySlug(created.slug, { includeUnpublished: true }),
    null,
  );
});

test("/api/blog works publicly without login while /api/admin/blog enforces admin role and generates AI articles", async () => {
  const fake = fakeDatabase();
  const accounts = createAccountStore(fake.db);
  await accounts.initialize();
  const blog = createBlogStore(fake.db);
  await blog.initialize({ autoSeed: true });
  const admin = createAdminStore(fake.db);
  await accounts.setup({
    teacher: { username: "teacher1", password: "password123" },
    student: { username: "student1", password: "password123" },
  });

  const backend = createBackend({
    service: { fetch: async () => new Response("ok") },
    connect: async () => ({
      store: {},
      accounts,
      blog,
      admin,
      forUser: () => ({}),
      close: async () => {},
    }),
    databaseSettings: { username: "u", password: "p" },
    requireAccounts: true,
    env: { OPENAI_API_KEY: "mock-key" },
  });

  try {
    // Public GET works without cookie
    const pubRes = await backend.fetch(
      new Request(
        "http://localhost:4173/api/blog?category=conversation&limit=5",
      ),
    );
    assert.equal(pubRes.status, 200);
    const pubBody = await pubRes.json();
    assert.equal(pubBody.fromDb, true);
    assert.equal(pubBody.posts.length, 5);
    assert.ok(pubBody.categoryCounts.all >= 30);

    // Public single slug lookup works
    const singleRes = await backend.fetch(
      new Request(
        `http://localhost:4173/api/blog?slug=${encodeURIComponent(pubBody.posts[0].slug)}`,
      ),
    );
    assert.equal(singleRes.status, 200);
    assert.equal((await singleRes.json()).post.slug, pubBody.posts[0].slug);

    // Admin login: admin holds full blog view/moderate/create/update/delete permissions;
    // non-privileged accounts (student1) receive 403 on /api/admin/blog.
    const loginRes = await backend.fetch(
      new Request("http://localhost:4173/api/auth/login", {
        method: "POST",
        headers: { origin: "http://localhost:4173" },
        body: JSON.stringify({ username: "teacher1", password: "password123" }),
      }),
    );
    const adminCookie = loginRes.headers.get("set-cookie").split(";")[0];

    const studentLoginRes = await backend.fetch(
      new Request("http://localhost:4173/api/auth/login", {
        method: "POST",
        headers: { origin: "http://localhost:4173" },
        body: JSON.stringify({ username: "student1", password: "password123" }),
      }),
    );
    const studentCookie = studentLoginRes.headers
      .get("set-cookie")
      .split(";")[0];

    assert.equal(
      (
        await backend.fetch(
          new Request("http://localhost:4173/api/admin/blog", {
            method: "POST",
            headers: { origin: "http://localhost:4173", cookie: adminCookie },
            body: JSON.stringify({ action: "list" }),
          }),
        )
      ).status,
      200,
    );

    // Seed an editor role holding BLOG_CREATE / BLOG_UPDATE / BLOG_DELETE for authoring.
    fake.rows.accounts[0].roles = [
      {
        code: "editor",
        name: "Editor",
        permissions: ["BLOG_VIEW", "BLOG_CREATE", "BLOG_UPDATE", "BLOG_DELETE"],
        active: true,
      },
    ];
    const adminAccount = await accounts.login({
      username: "teacher1",
      password: "password123",
    });
    await accounts.manageUser(
      {
        action: "create",
        username: "editor1",
        password: "password123",
        roles: ["editor"],
      },
      adminAccount,
    );
    const editorLogin = await backend.fetch(
      new Request("http://localhost:4173/api/auth/login", {
        method: "POST",
        headers: { origin: "http://localhost:4173" },
        body: JSON.stringify({ username: "editor1", password: "password123" }),
      }),
    );
    const cookie = editorLogin.headers.get("set-cookie").split(";")[0];

    assert.equal(
      (
        await backend.fetch(
          new Request("http://localhost:4173/api/admin/blog", {
            method: "POST",
            headers: { origin: "http://localhost:4173", cookie: studentCookie },
            body: JSON.stringify({ action: "generate", topic: "Кто" }),
          }),
        )
      ).status,
      403,
    );

    const origFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      Response.json({
        status: "completed",
        output: [
          {
            content: [
              {
                type: "output_text",
                text: JSON.stringify({
                  slug: "ai-phan-biet-kto-chto",
                  category: "grammar",
                  level: "A1",
                  readTimeVi: "5 phút đọc",
                  readTimeRu: "5 мин чтения",
                  previewRu: "Кто это? Что это?",
                  titleVi: "Phân biệt Кто và Что cho người mới",
                  titleRu: "Разница между Кто и Что для начинающих",
                  excerptVi: "Dùng Кто cho người/động vật và Что cho đồ vật.",
                  excerptRu: "Кто — одушевлённые, Что — неодушевлённые.",
                  sectionsVi: [
                    {
                      heading: "1. Quy tắc cơ bản",
                      paragraphs: ["Кто hỏi về sinh vật sống."],
                      examples: [["Кто это?", "Đây là ai?", "Это врач."]],
                    },
                  ],
                  sectionsRu: [
                    {
                      heading: "1. Базовое правило",
                      paragraphs: ["Кто относится к людям и животным."],
                      examples: [["Кто это?", "О человеке", "Это врач."]],
                    },
                  ],
                }),
              },
            ],
          },
        ],
      });
    try {
      const genRes = await backend.fetch(
        new Request("http://localhost:4173/api/admin/blog", {
          method: "POST",
          headers: { origin: "http://localhost:4173", cookie },
          body: JSON.stringify({
            action: "generate",
            topic: "Кто và Что",
            category: "grammar",
            level: "A1",
          }),
        }),
      );
      assert.equal(genRes.status, 200);
      const generated = await genRes.json();
      assert.equal(generated.post.slug, "ai-phan-biet-kto-chto");
      assert.equal(generated.post.source, "ai");
      assert.equal(generated.post.status, "draft");
    } finally {
      globalThis.fetch = origFetch;
    }
  } finally {
    await backend.close();
  }
});

test("/api/speech/tts requires auth when requireAccounts is true, rate-limits, and synthesizes Russian WAV", async () => {
  const { default: service } =
    await import("../src/lib/server/exam/exam-service.mjs");
  let currentUser = null;
  const savedAssets = new Map();
  const backend = createBackend({
    service,
    requireAccounts: true,
    databaseSettings: { username: "u", password: "p" },
    connect: async () => ({
      store: {
        getAsset: async (id) => savedAssets.get(id) || null,
        saveAsset: async (asset) => {
          savedAssets.set(asset._id, asset);
        },
      },
      accounts: {
        configured: async () => true,
        getUser: async () => currentUser,
      },
      forUser: () => ({}),
      close: async () => {},
    }),
  });
  try {
    const anonRes = await backend.fetch(
      new Request(
        `http://localhost:4173/api/speech/tts?text=${encodeURIComponent("у́тро")}`,
      ),
    );
    assert.equal(anonRes.status, 401);

    currentUser = { id: "u-tts-1", username: "learner", isAdmin: false };
    const badRes = await backend.fetch(
      new Request("http://localhost:4173/api/speech/tts?text="),
    );
    assert.equal(badRes.status, 400);

    const okRes = await backend.fetch(
      new Request(
        `http://localhost:4173/api/speech/tts?text=${encodeURIComponent("у́тро")}`,
      ),
    );
    assert.equal(okRes.status, 200);
    assert.equal(okRes.headers.get("content-type"), "audio/wav");
    const wav = Buffer.from(await okRes.arrayBuffer());
    assert.equal(wav.subarray(0, 4).toString("ascii"), "RIFF");
    assert.equal(savedAssets.size, 1);

    const burst = await Promise.all(
      ["один", "два", "три", "четыре", "пять", "шесть"].map((word) =>
        backend.fetch(
          new Request(
            `http://localhost:4173/api/speech/tts?text=${encodeURIComponent(word)}`,
          ),
        ),
      ),
    );
    for (const res of burst) {
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("content-type"), "audio/wav");
    }

    // 8 requests used above; 22 more hit the 30/min limit, 31st gets 429.
    for (let i = 0; i < 22; i++) {
      const res = await backend.fetch(
        new Request(
          `http://localhost:4173/api/speech/tts?text=${encodeURIComponent("у́тро")}`,
        ),
      );
      assert.equal(res.status, 200);
    }
    const limitedRes = await backend.fetch(
      new Request(
        `http://localhost:4173/api/speech/tts?text=${encodeURIComponent("у́тро")}`,
      ),
    );
    assert.equal(limitedRes.status, 429);
  } finally {
    await backend.close();
  }
});

test("/api/feedback accepts public feedback and /api/admin/feedback manages it", async () => {
  const fake = fakeDatabase();
  const accounts = createAccountStore(fake.db);
  await accounts.initialize();
  const feedback = createFeedbackStore(fake.db);
  await feedback.initialize();
  const admin = createAdminStore(fake.db);
  await accounts.setup({
    teacher: { username: "adminuser", password: "password123" },
    student: { username: "learner1", password: "password123" },
  });

  const backend = createBackend({
    service: { fetch: async () => new Response("ok") },
    connect: async () => ({
      accounts,
      feedback,
      admin,
      store: {},
      forUser: () => ({}),
      close: async () => {},
    }),
    requireAccounts: true,
    databaseSettings: { username: "u", password: "p" },
  });

  try {
    const shortRes = await backend.fetch(
      new Request("http://localhost:4173/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:4173",
        },
        body: JSON.stringify({ category: "bug", message: "ab" }),
      }),
    );
    assert.equal(shortRes.status, 400);

    const okRes = await backend.fetch(
      new Request("http://localhost:4173/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:4173",
        },
        body: JSON.stringify({
          category: "feature",
          message: "Nên thêm bài luyện phát âm theo chủ đề.",
          contact: "banhoc@example.com",
        }),
      }),
    );
    assert.equal(okRes.status, 200);
    const created = await okRes.json();
    assert.equal(created.saved, true);
    assert.ok(created.feedback?.id);

    // Unauthenticated admin access rejected
    assert.equal(
      (
        await backend.fetch(
          new Request("http://localhost:4173/api/admin/feedback", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              origin: "http://localhost:4173",
            },
            body: JSON.stringify({ action: "list" }),
          }),
        )
      ).status,
      401,
    );

    const adminUser = await accounts.login({
      username: "adminuser",
      password: "password123",
    });
    // Grant a feedback manager role (admin role is scoped to overview, users, blog moderation).
    fake.rows.accounts[0].roles = [
      {
        code: "fb_mgr",
        name: "Feedback Manager",
        permissions: ["FEEDBACK_VIEW", "FEEDBACK_MANAGE"],
        active: true,
      },
    ];
    await accounts.manageUser(
      {
        action: "create",
        username: "fbuser",
        password: "password123",
        roles: ["fb_mgr"],
      },
      adminUser,
    );
    const fbUser = await accounts.login({
      username: "fbuser",
      password: "password123",
    });
    const adminCookie = `russo.account=${await accounts.createSession(fbUser)}`;

    const listRes = await backend.fetch(
      new Request("http://localhost:4173/api/admin/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:4173",
          cookie: adminCookie,
        },
        body: JSON.stringify({ action: "list", search: "phát âm" }),
      }),
    );
    assert.equal(listRes.status, 200);
    const listData = await listRes.json();
    assert.equal(listData.total, 1);
    assert.equal(listData.rows[0].status, "new");

    const doneRes = await backend.fetch(
      new Request("http://localhost:4173/api/admin/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:4173",
          cookie: adminCookie,
        },
        body: JSON.stringify({
          action: "update",
          id: created.feedback.id,
          status: "done",
        }),
      }),
    );
    assert.equal(doneRes.status, 200);
    assert.equal((await doneRes.json()).feedback.status, "done");

    const delRes = await backend.fetch(
      new Request("http://localhost:4173/api/admin/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:4173",
          cookie: adminCookie,
        },
        body: JSON.stringify({
          action: "delete",
          id: created.feedback.id,
        }),
      }),
    );
    assert.equal(delRes.status, 200);

    // Unauthenticated GET /api/feedback is rejected; authenticated GET returns only sender's own items + admin reply
    const unauthGet = await backend.fetch(
      new Request("http://localhost:4173/api/feedback", { method: "GET" }),
    );
    assert.equal(unauthGet.status, 401);

    fake.rows.accounts[0].roles.push({
      code: "blogger",
      name: "Blogger",
      permissions: ["BLOG_VIEW", "BLOG_CREATE", "CHAT_USE"],
      active: true,
    });
    await accounts.manageUser(
      {
        action: "create",
        username: "student_fb",
        password: "password123",
        roles: ["student"],
      },
      adminUser,
    );
    const studentUser = await accounts.login({
      username: "student_fb",
      password: "password123",
    });
    const studentCookie = `russo.account=${await accounts.createSession(studentUser)}`;

    await accounts.manageUser(
      {
        action: "create",
        username: "blogger_fb",
        password: "password123",
        roles: ["blogger"],
      },
      adminUser,
    );
    const bloggerUser = await accounts.login({
      username: "blogger_fb",
      password: "password123",
    });
    const bloggerCookie = `russo.account=${await accounts.createSession(bloggerUser)}`;

    const stSubmit = await backend.fetch(
      new Request("http://localhost:4173/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:4173",
          cookie: studentCookie,
        },
        body: JSON.stringify({
          kind: "report",
          category: "exam",
          title: "Câu 12 bị thiếu đáp án",
          message: "Bài luyện A2 câu 12 thiếu lựa chọn đúng.",
          page: "/practice",
        }),
      }),
    );
    assert.equal(stSubmit.status, 200);
    const stData = await stSubmit.json();
    assert.equal(stData.feedback.kind, "report");
    assert.equal(stData.feedback.senderRole, "Người làm bài");

    const bgSubmit = await backend.fetch(
      new Request("http://localhost:4173/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:4173",
          cookie: bloggerCookie,
        },
        body: JSON.stringify({
          kind: "feedback",
          category: "report",
          title: "Đề xuất nút xem trước bài blog",
          message: "Nên thêm nút xem trước bài viết trước khi gửi duyệt.",
          page: "/admin/posts",
        }),
      }),
    );
    assert.equal(bgSubmit.status, 200);
    const bgData = await bgSubmit.json();
    assert.equal(bgData.feedback.senderRole, "Blogger");

    await backend.fetch(
      new Request("http://localhost:4173/api/admin/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:4173",
          cookie: adminCookie,
        },
        body: JSON.stringify({
          action: "update",
          id: stData.feedback.id,
          status: "done",
          adminReply: "Đã cập nhật lại câu hỏi số 12.",
        }),
      }),
    );

    const stMine = await (
      await backend.fetch(
        new Request("http://localhost:4173/api/feedback?state=done", {
          method: "GET",
          headers: { cookie: studentCookie },
        }),
      )
    ).json();
    assert.equal(stMine.total, 1);
    assert.equal(stMine.rows[0].title, "Câu 12 bị thiếu đáp án");
    assert.equal(stMine.rows[0].adminReply, "Đã cập nhật lại câu hỏi số 12.");

    const bgMine = await (
      await backend.fetch(
        new Request("http://localhost:4173/api/feedback", {
          method: "GET",
          headers: { cookie: bloggerCookie },
        }),
      )
    ).json();
    assert.equal(bgMine.total, 1);
    assert.equal(bgMine.rows[0].page, "/admin/posts");
  } finally {
    await backend.close();
  }
});

test("blog editorial moderation enforces status transitions, rejection reason, optimistic concurrency, and legacy migration", async () => {
  const fake = fakeDatabase();
  const accounts = createAccountStore(fake.db);
  await accounts.initialize();
  const blog = createBlogStore(fake.db);
  await blog.initialize({ autoSeed: false });

  // Insert legacy docs (one published, one hidden) without status field and run migration.
  await fake.db.collection("blog_posts").insertOne({
    _id: "legacy-pub",
    slug: "legacy-pub",
    category: "grammar",
    categoryLabel: "Ngữ pháp",
    categoryLabelRu: "Грамматика",
    level: "A1",
    date: "2026-01-01",
    published: true,
    titleVi: "Bài cũ đã xuất bản",
    titleRu: "Старая статья",
    excerptVi: "Tóm tắt",
    excerptRu: "Описание",
    sectionsVi: [{ heading: "1", paragraphs: ["Nội dung"] }],
    sectionsRu: [{ heading: "1", paragraphs: ["Текст"] }],
  });
  await fake.db.collection("blog_posts").insertOne({
    _id: "legacy-hidden",
    slug: "legacy-hidden",
    category: "grammar",
    categoryLabel: "Ngữ pháp",
    categoryLabelRu: "Грамматика",
    level: "A1",
    date: "2026-01-01",
    published: false,
    titleVi: "Bài cũ đang ẩn",
    titleRu: "Скрытая статья",
    excerptVi: "Tóm tắt",
    excerptRu: "Описание",
    sectionsVi: [{ heading: "1", paragraphs: ["Nội dung"] }],
    sectionsRu: [{ heading: "1", paragraphs: ["Текст"] }],
  });
  const migrated = await blog.migrateEditorialStatus();
  assert.equal(migrated.migrated, 2);
  assert.equal(
    (await blog.getBySlug("legacy-pub", { includeUnpublished: true })).status,
    "published",
  );
  // Legacy hidden stays hidden — never promoted to pending.
  assert.equal(
    (await blog.getBySlug("legacy-hidden", { includeUnpublished: true }))
      .status,
    "hidden",
  );

  const pendingPost = await blog.createPost({
    titleVi: "Bài chờ duyệt",
    titleRu: "Статья на проверке",
    excerptVi: "Mô tả",
    excerptRu: "Описание",
    category: "grammar",
    level: "A2",
    status: "pending",
    authorName: "Tác giả A",
    submittedAt: new Date(),
    sectionsVi: [{ heading: "1", paragraphs: ["Nội dung chờ duyệt"] }],
    sectionsRu: [{ heading: "1", paragraphs: ["Текст на проверке"] }],
  });
  // Pending post is hidden from public blog.
  assert.equal(await blog.getBySlug(pendingPost.slug), null);

  const admin = createAdminStore(fake.db);
  await accounts.setup({
    teacher: { username: "modadmin", password: "password123" },
    student: { username: "learner1", password: "password123" },
  });
  const backend = createBackend({
    service: { fetch: async () => new Response("ok") },
    connect: async () => ({
      accounts,
      blog,
      admin,
      store: {},
      forUser: () => ({}),
      close: async () => {},
    }),
    requireAccounts: true,
    databaseSettings: { username: "u", password: "p" },
  });

  try {
    const modUser = await accounts.login({
      username: "modadmin",
      password: "password123",
    });
    const cookie = `russo.account=${await accounts.createSession(modUser)}`;

    // Reject requires 10-1000 char reason (422)
    const shortReject = await backend.fetch(
      new Request("http://localhost:4173/api/admin/blog", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:4173",
          cookie,
        },
        body: JSON.stringify({
          action: "reject",
          id: pendingPost.slug,
          expectedVersion: pendingPost.version,
          reason: "ngắn",
        }),
      }),
    );
    assert.equal(shortReject.status, 422);

    // Approve pending post -> published and visible publicly
    const approveRes = await backend.fetch(
      new Request("http://localhost:4173/api/admin/blog", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:4173",
          cookie,
        },
        body: JSON.stringify({
          action: "approve",
          id: pendingPost.slug,
          expectedVersion: 1,
        }),
      }),
    );
    assert.equal(approveRes.status, 200);
    const approved = (await approveRes.json()).post;
    assert.equal(approved.status, "published");
    assert.equal(approved.version, 2);
    assert.ok(await blog.getBySlug(pendingPost.slug));

    // Stale expectedVersion returns 409 conflict
    const staleHide = await backend.fetch(
      new Request("http://localhost:4173/api/admin/blog", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:4173",
          cookie,
        },
        body: JSON.stringify({
          action: "hide",
          id: pendingPost.slug,
          expectedVersion: 1,
          reason: "Cần cập nhật lại ví dụ cho rõ hơn.",
        }),
      }),
    );
    assert.equal(staleHide.status, 409);

    // Valid hide moves to hidden
    const hideRes = await backend.fetch(
      new Request("http://localhost:4173/api/admin/blog", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:4173",
          cookie,
        },
        body: JSON.stringify({
          action: "hide",
          id: pendingPost.slug,
          expectedVersion: 2,
          reason: "Cần cập nhật lại ví dụ cho rõ hơn.",
        }),
      }),
    );
    assert.equal(hideRes.status, 200);
    assert.equal((await hideRes.json()).post.status, "hidden");
    assert.equal(await blog.getBySlug(pendingPost.slug), null);
  } finally {
    await backend.close();
  }
});

test("every interface theme has its own complete set of new words", () => {
  assert.deepEqual(Object.keys(THEME_VOCAB).sort(), [
    "christmas",
    "default",
    "halloween",
    "mid-autumn",
    "new-year",
    "red-gold",
    "tet",
  ]);
  assert.equal(themeVocabFor("unknown"), THEME_VOCAB.default);
  const seen = new Set(DAILY_VOCAB.map((item) => item.word));
  for (const set of Object.values(THEME_VOCAB)) {
    assert.ok(set.symbol && set.titleVi && set.titleRu);
    for (const level of ["A1", "A2", "B1+"]) {
      const words = set.words.filter((item) => item.level === level);
      assert.equal(words.length, 12);
    }
    for (const item of set.words) {
      assert.ok(!seen.has(item.word), `${item.word} is listed twice`);
      seen.add(item.word);
      for (const key of Object.keys(DAILY_VOCAB[0])) {
        assert.ok(item[key], `${item.word} has no ${key}`);
      }
      // The card reads aloud what stands before the first dash.
      assert.equal(item.example.split(" — ")[0], item.exampleRu);
      // A Russian word of several syllables shows its stress.
      for (const word of `${item.word} ${item.exampleRu}`.split(
        /[^а-яё\u0301]+/i,
      )) {
        const vowels = word.match(/[аеёиоуыэюя]/gi) || [];
        if (vowels.length > 1) assert.match(word, /[\u0301ё]/i);
      }
    }
  }
});
