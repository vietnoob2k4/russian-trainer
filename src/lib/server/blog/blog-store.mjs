import {
  blogCategoryLabels,
  getSeedBlogDocuments,
} from "../../shared/blog-seed-catalog.js";
import { ai } from "../ai/openai-client.mjs";

const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });

const allowedCategories = Object.keys(blogCategoryLabels);

const slugify = (input) =>
  String(input || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    // The slug is the document id; admin routes accept ids up to 90 chars.
    .slice(0, 90)
    .replace(/-+$/, "");

function normalizeSections(sections) {
  if (!Array.isArray(sections) || !sections.length)
    throw fail("Bài viết cần ít nhất 1 mục nội dung.");
  if (sections.length > 12) throw fail("Tối đa 12 mục trong một bài viết.");
  return sections.map((sec, idx) => {
    const heading = String(sec?.heading || "").trim();
    if (!heading || heading.length > 160)
      throw fail(`Tiêu đề mục ${idx + 1} cần 1–160 ký tự.`);
    const paragraphs = Array.isArray(sec?.paragraphs)
      ? sec.paragraphs
          .map((p) => String(p || "").trim())
          .filter(Boolean)
          .slice(0, 12)
      : [];
    if (!paragraphs.length)
      throw fail(`Mục "${heading}" cần ít nhất 1 đoạn văn.`);
    const examples = Array.isArray(sec?.examples)
      ? sec.examples
          .filter((row) => Array.isArray(row) && row.length >= 2)
          .slice(0, 16)
          .map((row) => [
            String(row[0] || "")
              .trim()
              .slice(0, 160),
            String(row[1] || "")
              .trim()
              .slice(0, 260),
            String(row[2] || "")
              .trim()
              .slice(0, 260),
          ])
      : [];
    return {
      heading,
      paragraphs: paragraphs.map((p) => p.slice(0, 2000)),
      ...(examples.length ? { examples } : {}),
    };
  });
}

function validatePostPayload(body, existing = null) {
  const category = body.category ?? existing?.category ?? "grammar";
  if (!allowedCategories.includes(category))
    throw fail("Chuyên mục bài viết không hợp lệ.");

  const titleVi = String(body.titleVi ?? existing?.titleVi ?? "").trim();
  const titleRu = String(body.titleRu ?? existing?.titleRu ?? titleVi).trim();
  if (!titleVi || titleVi.length > 200)
    throw fail("Tiêu đề tiếng Việt cần 1–200 ký tự.");
  if (!titleRu || titleRu.length > 200)
    throw fail("Tiêu đề tiếng Nga cần 1–200 ký tự.");

  const excerptVi = String(body.excerptVi ?? existing?.excerptVi ?? "").trim();
  const excerptRu = String(
    body.excerptRu ?? existing?.excerptRu ?? excerptVi,
  ).trim();
  if (!excerptVi || excerptVi.length > 500)
    throw fail("Mô tả ngắn tiếng Việt cần 1–500 ký tự.");
  if (!excerptRu || excerptRu.length > 500)
    throw fail("Mô tả ngắn tiếng Nga cần 1–500 ký tự.");

  const rawSlug = body.slug ?? existing?.slug ?? titleVi;
  const slug = slugify(rawSlug) || `bai-viet-${Date.now()}`;

  const level = String(body.level ?? existing?.level ?? "A1")
    .trim()
    .slice(0, 24);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || ""))
    ? String(body.date)
    : existing?.date || new Date().toISOString().slice(0, 10);

  const sectionsVi = body.sectionsVi
    ? normalizeSections(body.sectionsVi)
    : existing?.sectionsVi || [];
  if (!sectionsVi.length) throw fail("Bài viết cần ít nhất 1 mục nội dung.");
  const sectionsRu = body.sectionsRu
    ? normalizeSections(body.sectionsRu)
    : existing?.sectionsRu?.length
      ? existing.sectionsRu
      : sectionsVi;

  const readTimeVi = String(
    body.readTimeVi ?? existing?.readTimeVi ?? "5 phút đọc",
  )
    .trim()
    .slice(0, 40);
  const readTimeRu = String(
    body.readTimeRu ?? existing?.readTimeRu ?? "5 мин чтения",
  )
    .trim()
    .slice(0, 40);

  return {
    slug,
    category,
    categoryLabel: blogCategoryLabels[category].vi,
    categoryLabelRu: blogCategoryLabels[category].ru,
    level,
    readTimeVi,
    readTimeRu,
    date,
    featured:
      body.featured !== undefined
        ? !!body.featured
        : !!(existing?.featured ?? false),
    published:
      body.published !== undefined
        ? !!body.published
        : (existing?.published ?? true),
    previewRu: String(body.previewRu ?? existing?.previewRu ?? "")
      .trim()
      .slice(0, 240),
    titleVi,
    titleRu,
    excerptVi,
    excerptRu,
    sectionsVi,
    sectionsRu,
    source: body.source || existing?.source || "admin",
  };
}

const toPublicDoc = (doc) =>
  doc
    ? {
        id: String(doc._id),
        slug: doc.slug,
        category: doc.category,
        categoryLabel: doc.categoryLabel,
        categoryLabelRu: doc.categoryLabelRu,
        level: doc.level,
        readTimeVi: doc.readTimeVi,
        readTimeRu: doc.readTimeRu,
        date: doc.date,
        featured: !!doc.featured,
        published: doc.published !== false,
        previewRu: doc.previewRu || "",
        titleVi: doc.titleVi,
        titleRu: doc.titleRu,
        excerptVi: doc.excerptVi,
        excerptRu: doc.excerptRu,
        sectionsVi: doc.sectionsVi || [],
        sectionsRu: doc.sectionsRu || [],
        source: doc.source || "seed",
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      }
    : null;

const blogAiSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "slug",
    "category",
    "level",
    "readTimeVi",
    "readTimeRu",
    "previewRu",
    "titleVi",
    "titleRu",
    "excerptVi",
    "excerptRu",
    "sectionsVi",
    "sectionsRu",
  ],
  properties: {
    slug: { type: "string" },
    category: { type: "string", enum: allowedCategories },
    level: { type: "string" },
    readTimeVi: { type: "string" },
    readTimeRu: { type: "string" },
    previewRu: { type: "string" },
    titleVi: { type: "string" },
    titleRu: { type: "string" },
    excerptVi: { type: "string" },
    excerptRu: { type: "string" },
    sectionsVi: {
      type: "array",
      minItems: 1,
      maxItems: 4,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["heading", "paragraphs", "examples"],
        properties: {
          heading: { type: "string" },
          paragraphs: { type: "array", minItems: 1, items: { type: "string" } },
          examples: {
            type: "array",
            items: {
              type: "array",
              minItems: 3,
              maxItems: 3,
              items: { type: "string" },
            },
          },
        },
      },
    },
    sectionsRu: {
      type: "array",
      minItems: 1,
      maxItems: 4,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["heading", "paragraphs", "examples"],
        properties: {
          heading: { type: "string" },
          paragraphs: { type: "array", minItems: 1, items: { type: "string" } },
          examples: {
            type: "array",
            items: {
              type: "array",
              minItems: 3,
              maxItems: 3,
              items: { type: "string" },
            },
          },
        },
      },
    },
  },
};

export function createBlogStore(db) {
  const collection = db.collection("blog_posts");
  return {
    async initialize({ autoSeed = true } = {}) {
      await Promise.all([
        collection.createIndex({ slug: 1 }, { unique: true }),
        collection.createIndex({ published: 1, date: -1 }),
        collection.createIndex({ category: 1, date: -1 }),
      ]);
      if (autoSeed) {
        const count = await collection.countDocuments({});
        if (count === 0) {
          await this.upsertSeed(getSeedBlogDocuments());
        }
      }
    },

    async upsertSeed(docs = getSeedBlogDocuments()) {
      const now = new Date();
      const ops = docs.map((raw) => {
        const doc = validatePostPayload({ ...raw, source: "seed" });
        return {
          updateOne: {
            filter: { slug: doc.slug },
            update: {
              $setOnInsert: {
                _id: doc.slug,
                ...doc,
                createdAt: now,
                updatedAt: now,
              },
            },
            upsert: true,
          },
        };
      });
      if (!ops.length)
        return { inserted: 0, total: await collection.countDocuments({}) };
      const result = await collection.bulkWrite(ops, { ordered: false });
      return {
        inserted: result?.upsertedCount || 0,
        total: await collection.countDocuments({}),
      };
    },

    async listPublic({
      category = "all",
      level = "",
      search = "",
      limit = 100,
      offset = 0,
    } = {}) {
      const query = { published: { $ne: false } };
      if (
        category &&
        category !== "all" &&
        allowedCategories.includes(category)
      ) {
        query.category = category;
      }
      if (level) {
        query.level = {
          $regex: String(level).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
          $options: "i",
        };
      }
      const trimmed = String(search || "").trim();
      if (trimmed) {
        const rx = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        query.$or = [
          { titleVi: { $regex: rx, $options: "i" } },
          { titleRu: { $regex: rx, $options: "i" } },
          { excerptVi: { $regex: rx, $options: "i" } },
          { excerptRu: { $regex: rx, $options: "i" } },
          { previewRu: { $regex: rx, $options: "i" } },
          { categoryLabel: { $regex: rx, $options: "i" } },
          { categoryLabelRu: { $regex: rx, $options: "i" } },
        ];
      }
      const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));
      const safeOffset = Math.max(0, Number(offset) || 0);
      const [rows, total, allPublished] = await Promise.all([
        collection
          .find(query)
          .sort({ featured: -1, date: -1, createdAt: -1 })
          .skip(safeOffset)
          .limit(safeLimit)
          .toArray(),
        collection.countDocuments(query),
        collection
          .find({ published: { $ne: false } }, { projection: { category: 1 } })
          .toArray(),
      ]);
      const categoryCounts = { all: allPublished.length };
      for (const item of allPublished) {
        categoryCounts[item.category] =
          (categoryCounts[item.category] || 0) + 1;
      }
      return {
        posts: rows.map(toPublicDoc),
        total,
        categoryCounts,
        hasMore: safeOffset + rows.length < total,
      };
    },

    async getBySlug(slug, { includeUnpublished = false } = {}) {
      if (typeof slug !== "string" || !slug.trim()) return null;
      const query = includeUnpublished
        ? { slug: slug.trim() }
        : { slug: slug.trim(), published: { $ne: false } };
      const doc = await collection.findOne(query);
      return toPublicDoc(doc);
    },

    async countDocuments(query = {}) {
      return collection.countDocuments(query);
    },

    async listAdmin({
      search = "",
      category = "",
      state = "all",
      offset = 0,
    } = {}) {
      const query = {};
      if (state === "published") query.published = { $ne: false };
      if (state === "hidden") query.published = false;
      if (category && allowedCategories.includes(category)) {
        query.category = category;
      }
      const trimmed = String(search || "").trim();
      if (trimmed) {
        const rx = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        query.$or = [
          { titleVi: { $regex: rx, $options: "i" } },
          { titleRu: { $regex: rx, $options: "i" } },
          { slug: { $regex: rx, $options: "i" } },
        ];
      }
      const safeOffset = Math.max(0, Number(offset) || 0);
      const [rows, total] = await Promise.all([
        collection
          .find(query)
          .sort({ featured: -1, date: -1, updatedAt: -1 })
          .skip(safeOffset)
          .limit(20)
          .toArray(),
        collection.countDocuments(query),
      ]);
      return {
        rows: rows.map(toPublicDoc),
        total,
        hasMore: safeOffset + rows.length < total,
      };
    },

    async createPost(body) {
      const data = validatePostPayload(body);
      const now = new Date();
      let slug = data.slug;
      if (await collection.findOne({ slug })) {
        slug = `${data.slug.slice(0, 82)}-${Math.random().toString(36).slice(2, 7)}`;
      }
      const doc = {
        _id: slug,
        ...data,
        slug,
        createdAt: now,
        updatedAt: now,
      };
      await collection.insertOne(doc);
      return toPublicDoc(doc);
    },

    async updatePost(idOrSlug, body) {
      const existing = await collection.findOne({
        $or: [{ _id: idOrSlug }, { slug: idOrSlug }],
      });
      if (!existing) throw fail("Không tìm thấy bài viết.", 404);
      const next = validatePostPayload(body, existing);
      const set = {
        ...next,
        slug: existing.slug,
        updatedAt: new Date(),
      };
      await collection.updateOne({ _id: existing._id }, { $set: set });
      return toPublicDoc({ ...existing, ...set });
    },

    async deletePost(idOrSlug) {
      const result = await collection.deleteOne({
        $or: [{ _id: idOrSlug }, { slug: idOrSlug }],
      });
      if (!result.deletedCount) throw fail("Không tìm thấy bài viết.", 404);
      return { deleted: true };
    },

    async generatePostWithAi(
      env,
      { topic = "", category = "grammar", level = "A2" } = {},
    ) {
      if (!env.OPENAI_API_KEY)
        throw fail("Chưa cấu hình OpenAI API key để tạo bài viết AI.", 503);
      if (!allowedCategories.includes(category))
        throw fail("Chuyên mục bài viết không hợp lệ.");
      const instructions =
        "Bạn là biên tập viên blog học tiếng Nga Russo. Tạo MỘT bài viết chi tiết, chính xác về ngữ pháp/phát âm/giao tiếp tiếng Nga bằng CẢ HAI phiên bản: sectionsVi/titleVi/excerptVi (tiếng Việt giải thích tiếng Nga) VÀ sectionsRu/titleRu/excerptRu (100% tiếng Nga cho chế độ đắm mình). Mỗi phiên bản có 2-3 sections rõ ràng, có mảng examples gồm [tiêu đề/cụm tiếng Nga, giải thích ngắn, ví dụ câu tiếng Nga]. Trả về đúng JSON schema.";
      const generated = await ai(
        env,
        instructions,
        {
          category,
          level,
          topic:
            String(topic || "").trim() ||
            "Chủ đề tự chọn hữu ích cho người học tiếng Nga",
        },
        blogAiSchema,
      );
      return this.createPost({
        ...generated,
        source: "ai",
        published: true,
      });
    },
  };
}
