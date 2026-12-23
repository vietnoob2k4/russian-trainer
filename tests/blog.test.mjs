import { test } from "node:test";
import assert from "node:assert/strict";
import { createBlogStore } from "../src/lib/server/blog/blog-store.mjs";
import { createAdminStore } from "../src/lib/server/admin/admin.mjs";
import { createAccountStore } from "../src/lib/server/auth/accounts.mjs";
import { createBackend } from "../src/lib/server/http/api-handler.mjs";
import {
  getSeedBlogDocuments,
  resolveBlogPost,
} from "../src/lib/shared/blog-seed-catalog.js";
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

    // Admin login + AI article generation via /api/admin/blog
    const loginRes = await backend.fetch(
      new Request("http://localhost:4173/api/auth/login", {
        method: "POST",
        headers: { origin: "http://localhost:4173" },
        body: JSON.stringify({ username: "teacher1", password: "password123" }),
      }),
    );
    const cookie = loginRes.headers.get("set-cookie").split(";")[0];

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
    } finally {
      globalThis.fetch = origFetch;
    }
  } finally {
    await backend.close();
  }
});

test("/api/speech/tts synthesizes Russian WAV audio publicly and validates text length", async () => {
  const { default: service } =
    await import("../src/lib/server/exam/exam-service.mjs");
  const backend = createBackend({
    service,
    requireAccounts: true,
    databaseSettings: { username: "u", password: "p" },
    connect: async () => ({
      store: {},
      accounts: {
        configured: async () => true,
        getUser: async () => null,
      },
      forUser: () => ({}),
      close: async () => {},
    }),
  });
  try {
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
  } finally {
    await backend.close();
  }
});
