import {
  blogCategoryLabels,
  getSeedBlogDocuments,
} from "../../shared/blog-seed-catalog.js";
import { LEVELS } from "../../shared/exercise-types.js";
import { ai } from "../ai/openai-client.mjs";
import { fail } from "../http/errors.mjs";

const allowedCategories = Object.keys(blogCategoryLabels);
export const BLOG_STATUSES = [
  "draft",
  "pending",
  "published",
  "rejected",
  "hidden",
];

export function resolveBlogStatus(doc) {
  if (doc && BLOG_STATUSES.includes(doc.status)) return doc.status;
  return doc?.published === false ? "hidden" : "published";
}

function publishedFilter() {
  return {
    $or: [
      { status: "published" },
      { status: { $exists: false }, published: { $ne: false } },
    ],
  };
}

function statusFilter(status) {
  if (!status || status === "all") return null;
  if (status === "published") return publishedFilter();
  if (status === "hidden") {
    return {
      $or: [
        { status: "hidden" },
        { status: { $exists: false }, published: false },
      ],
    };
  }
  // Changes to a published article wait for review next to new articles.
  if (status === "pending") {
    return {
      $or: [
        { status: "pending" },
        {
          status: "published",
          "pendingRevision.submittedAt": { $exists: true },
        },
      ],
    };
  }
  if (BLOG_STATUSES.includes(status)) return { status };
  return null;
}

const STALE_POST =
  "Bài viết vừa được cập nhật ở nơi khác. Hãy tải lại trước khi thao tác.";

/** What a reviewer applies when approving a change to a published article. */
const REVISION_FIELDS = [
  "titleVi",
  "titleRu",
  "excerptVi",
  "excerptRu",
  "sectionsVi",
  "sectionsRu",
  "previewRu",
  "category",
  "categoryLabel",
  "categoryLabelRu",
  "level",
];

/** The fields a signed-in writer may set; ownership and status never pass. */
const contentOf = (body, actor) =>
  Object.fromEntries(
    [
      "titleVi",
      "titleRu",
      "excerptVi",
      "excerptRu",
      "sectionsVi",
      "sectionsRu",
      "previewRu",
      "category",
      "level",
      "readTimeVi",
      "readTimeRu",
      ...(actor.canModerate ? ["date", "featured"] : []),
    ]
      .filter((key) => body[key] !== undefined)
      .map((key) => [key, body[key]]),
  );

const mayManage = (actor, doc) =>
  !actor || actor.canModerate || (!!actor.id && doc.authorId === actor.id);

const versionOf = (doc) =>
  Number.isInteger(doc.version) && doc.version >= 1 ? doc.version : 1;

const versionFilter = (version) =>
  version === 1
    ? { $or: [{ version: 1 }, { version: { $exists: false } }] }
    : { version };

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

  const rawPublished =
    body.published !== undefined
      ? !!body.published
      : (existing?.published ?? true);
  const status = BLOG_STATUSES.includes(body.status)
    ? body.status
    : body.published !== undefined
      ? rawPublished
        ? "published"
        : "hidden"
      : existing
        ? resolveBlogStatus(existing)
        : rawPublished
          ? "published"
          : "hidden";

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
    status,
    published: status === "published",
    version:
      Number.isInteger(existing?.version) && existing.version >= 1
        ? existing.version
        : 1,
    authorId: body.authorId ?? existing?.authorId ?? null,
    authorName: body.authorName ?? existing?.authorName ?? null,
    submittedAt: body.submittedAt ?? existing?.submittedAt ?? null,
    reviewedAt: existing?.reviewedAt ?? null,
    reviewedBy: existing?.reviewedBy ?? null,
    rejectionReason: existing?.rejectionReason ?? null,
    hiddenReason: existing?.hiddenReason ?? null,
    publishedAt:
      existing?.publishedAt ??
      (status === "published" ? existing?.createdAt || null : null),
    reviewHistory: Array.isArray(existing?.reviewHistory)
      ? existing.reviewHistory
      : [],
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
        status: resolveBlogStatus(doc),
        published: resolveBlogStatus(doc) === "published",
        version:
          Number.isInteger(doc.version) && doc.version >= 1 ? doc.version : 1,
        authorId: doc.authorId ?? null,
        authorName: doc.authorName ?? null,
        submittedAt: doc.submittedAt ?? null,
        reviewedAt: doc.reviewedAt ?? null,
        reviewedBy: doc.reviewedBy ?? null,
        rejectionReason: doc.rejectionReason ?? null,
        hiddenReason: doc.hiddenReason ?? null,
        publishedAt: doc.publishedAt ?? null,
        reviewHistory: Array.isArray(doc.reviewHistory)
          ? doc.reviewHistory
          : [],
        pendingRevision: doc.pendingRevision ?? null,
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

/** What any visitor may read: no review notes and no unapproved edit. */
const toReaderDoc = (doc) => {
  const post = toPublicDoc(doc);
  if (!post) return null;
  for (const key of [
    "authorId",
    "reviewedBy",
    "rejectionReason",
    "hiddenReason",
    "reviewHistory",
    "pendingRevision",
  ])
    delete post[key];
  return post;
};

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
  let categoryCountsCache = null; // { counts, at }
  const invalidateCountsCache = () => {
    categoryCountsCache = null;
  };
  return {
    async initialize({ autoSeed = true } = {}) {
      await Promise.all([
        collection.createIndex({ slug: 1 }, { unique: true }),
        collection.createIndex({ published: 1, date: -1 }),
        collection.createIndex({
          status: 1,
          featured: -1,
          date: -1,
          createdAt: -1,
        }),
        collection.createIndex({ status: 1, submittedAt: -1, _id: 1 }),
        collection.createIndex({ authorId: 1, status: 1 }),
        collection.createIndex({ category: 1, date: -1 }),
      ]);
      if (autoSeed) {
        const count = collection.estimatedDocumentCount
          ? await collection.estimatedDocumentCount()
          : await collection.countDocuments({});
        if (count === 0) {
          await this.upsertSeed(getSeedBlogDocuments());
        }
      }
      await this.migrateEditorialStatus();
    },

    async migrateEditorialStatus() {
      const legacy = await collection
        .find({ status: { $exists: false } })
        .toArray();
      if (!legacy.length) return { migrated: 0 };
      const ops = legacy.map((doc) => {
        const status = doc.published === false ? "hidden" : "published";
        return {
          updateOne: {
            filter: { _id: doc._id, status: { $exists: false } },
            update: {
              $set: {
                status,
                published: status === "published",
                version:
                  Number.isInteger(doc.version) && doc.version >= 1
                    ? doc.version
                    : 1,
                ...(status === "published" && !doc.publishedAt
                  ? { publishedAt: doc.createdAt || null }
                  : {}),
              },
            },
          },
        };
      });
      await collection.bulkWrite(ops, { ordered: false });
      return { migrated: legacy.length };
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
      invalidateCountsCache();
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
      summaryOnly = false,
    } = {}) {
      const clauses = [publishedFilter()];
      if (
        category &&
        category !== "all" &&
        allowedCategories.includes(category)
      ) {
        clauses.push({ category });
      }
      if (level) {
        clauses.push({
          level: {
            $regex: String(level).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
            $options: "i",
          },
        });
      }
      const trimmed = String(search || "").trim();
      if (trimmed) {
        const rx = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        clauses.push({
          $or: [
            { titleVi: { $regex: rx, $options: "i" } },
            { titleRu: { $regex: rx, $options: "i" } },
            { excerptVi: { $regex: rx, $options: "i" } },
            { excerptRu: { $regex: rx, $options: "i" } },
            { previewRu: { $regex: rx, $options: "i" } },
            { categoryLabel: { $regex: rx, $options: "i" } },
            { categoryLabelRu: { $regex: rx, $options: "i" } },
          ],
        });
      }
      const query = clauses.length === 1 ? clauses[0] : { $and: clauses };
      const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));
      const safeOffset = Math.max(0, Number(offset) || 0);
      const freshCounts =
        categoryCountsCache && Date.now() - categoryCountsCache.at < 60000
          ? categoryCountsCache.counts
          : null;
      const [rows, total, allPublished] = await Promise.all([
        collection
          .find(
            query,
            summaryOnly ? { projection: { sectionsVi: 0, sectionsRu: 0 } } : {},
          )
          .sort({ featured: -1, date: -1, createdAt: -1 })
          .skip(safeOffset)
          .limit(safeLimit)
          .toArray(),
        collection.countDocuments(query),
        freshCounts
          ? Promise.resolve(null)
          : collection
              .find(publishedFilter(), { projection: { category: 1 } })
              .toArray(),
      ]);
      let categoryCounts = freshCounts;
      if (!categoryCounts) {
        categoryCounts = { all: allPublished.length };
        for (const item of allPublished) {
          categoryCounts[item.category] =
            (categoryCounts[item.category] || 0) + 1;
        }
        categoryCountsCache = { counts: categoryCounts, at: Date.now() };
      }
      return {
        posts: rows.map((row) => {
          const doc = toReaderDoc(row);
          if (summaryOnly && doc) {
            delete doc.sectionsVi;
            delete doc.sectionsRu;
          }
          return doc;
        }),
        total,
        categoryCounts,
        hasMore: safeOffset + rows.length < total,
      };
    },

    async getBySlug(slug, { includeUnpublished = false } = {}) {
      if (typeof slug !== "string" || !slug.trim()) return null;
      const clean = slug.trim();
      const query = includeUnpublished
        ? { slug: clean }
        : { $and: [{ slug: clean }, publishedFilter()] };
      const doc = await collection.findOne(query);
      return includeUnpublished ? toPublicDoc(doc) : toReaderDoc(doc);
    },

    async countDocuments(query = {}) {
      return collection.countDocuments(query);
    },

    async getStatusCounts(authorId = null) {
      const all = await collection
        .find(authorId ? { authorId } : {}, {
          projection: { status: 1, published: 1, pendingRevision: 1 },
        })
        .toArray();
      const counts = {
        draft: 0,
        pending: 0,
        published: 0,
        rejected: 0,
        hidden: 0,
        // Published articles with an edit in review; also in `published`.
        revisions: 0,
        all: all.length,
        total: all.length,
      };
      for (const item of all) {
        const st = resolveBlogStatus(item);
        counts[st] = (counts[st] || 0) + 1;
        if (st === "published" && item.pendingRevision) counts.revisions++;
      }
      return counts;
    },

    async listAdmin({
      search = "",
      category = "",
      author = "",
      authorId = null,
      state = "all",
      status = "",
      dateFrom = "",
      dateTo = "",
      offset = 0,
      limit = 20,
    } = {}) {
      const clauses = authorId ? [{ authorId }] : [];
      const targetStatus = status || state;
      const sf = statusFilter(targetStatus);
      if (sf) clauses.push(sf);
      if (category && allowedCategories.includes(category)) {
        clauses.push({ category });
      }
      const authorTerm = String(author || "").trim();
      if (authorTerm) {
        const rx = authorTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        clauses.push({
          $or: [
            { authorName: { $regex: rx, $options: "i" } },
            { authorId: { $regex: rx, $options: "i" } },
          ],
        });
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(dateFrom || ""))) {
        clauses.push({ date: { $gte: String(dateFrom) } });
      }
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(dateTo || ""))) {
        clauses.push({ date: { $lt: `${String(dateTo)}\uffff` } });
      }
      const trimmed = String(search || "").trim();
      if (trimmed) {
        const rx = trimmed.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        clauses.push({
          $or: [
            { titleVi: { $regex: rx, $options: "i" } },
            { titleRu: { $regex: rx, $options: "i" } },
            { slug: { $regex: rx, $options: "i" } },
            { authorName: { $regex: rx, $options: "i" } },
          ],
        });
      }
      const query =
        clauses.length === 0
          ? {}
          : clauses.length === 1
            ? clauses[0]
            : { $and: clauses };
      const safeOffset = Math.max(0, Number(offset) || 0);
      const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
      const [rows, total, statusCounts] = await Promise.all([
        collection
          .find(query)
          .sort({ submittedAt: -1, date: -1, updatedAt: -1, _id: 1 })
          .skip(safeOffset)
          .limit(safeLimit)
          .toArray(),
        collection.countDocuments(query),
        this.getStatusCounts(authorId),
      ]);
      return {
        rows: rows.map(toPublicDoc),
        total,
        statusCounts,
        hasMore: safeOffset + rows.length < total,
      };
    },

    async moderatePost({
      idOrSlug,
      action,
      expectedVersion,
      reason = "",
      actor = null,
      now = Date.now,
    }) {
      if (!["approve", "reject", "hide"].includes(action)) {
        throw fail("Thao tác kiểm duyệt bài viết không hợp lệ.", 400);
      }
      const existing = await collection.findOne({
        $or: [{ _id: idOrSlug }, { slug: idOrSlug }],
      });
      if (!existing) throw fail("Không tìm thấy bài viết.", 404);

      const currentStatus = resolveBlogStatus(existing);
      const currentVersion =
        Number.isInteger(existing.version) && existing.version >= 1
          ? existing.version
          : 1;

      if (
        expectedVersion !== undefined &&
        expectedVersion !== null &&
        Number(expectedVersion) !== currentVersion
      ) {
        throw fail(
          "Bài viết vừa được cập nhật ở nơi khác. Hãy tải lại trước khi thao tác.",
          409,
        );
      }

      const cleanReason = typeof reason === "string" ? reason.trim() : "";
      if (
        (action === "reject" || action === "hide") &&
        (cleanReason.length < 10 || cleanReason.length > 1000)
      ) {
        throw fail("Lý do cần từ 10 đến 1000 ký tự.", 422);
      }

      const at = new Date(now());
      const reviewer = actor?.username || actor?.id || "admin";
      let nextStatus = currentStatus;
      let patch = {};

      if (action === "approve") {
        if (currentStatus !== "pending" && !existing.pendingRevision) {
          throw fail(
            "Chỉ có thể duyệt bài viết đang ở trạng thái chờ duyệt.",
            409,
          );
        }
        nextStatus = "published";
        const rev = existing.pendingRevision || null;
        patch = {
          ...(rev
            ? {
                titleVi: rev.titleVi ?? existing.titleVi,
                titleRu: rev.titleRu ?? existing.titleRu,
                excerptVi: rev.excerptVi ?? existing.excerptVi,
                excerptRu: rev.excerptRu ?? existing.excerptRu,
                sectionsVi: rev.sectionsVi ?? existing.sectionsVi,
                sectionsRu: rev.sectionsRu ?? existing.sectionsRu,
                previewRu: rev.previewRu ?? existing.previewRu,
                category: rev.category ?? existing.category,
                categoryLabel: rev.categoryLabel ?? existing.categoryLabel,
                categoryLabelRu:
                  rev.categoryLabelRu ?? existing.categoryLabelRu,
                level: rev.level ?? existing.level,
              }
            : {}),
          status: "published",
          published: true,
          publishedAt: existing.publishedAt || at,
          rejectionReason: null,
          hiddenReason: null,
          pendingRevision: null,
        };
      } else if (action === "reject") {
        const isRevision =
          currentStatus === "published" && !!existing.pendingRevision;
        if (currentStatus !== "pending" && !isRevision) {
          throw fail(
            "Chỉ có thể từ chối bài viết đang ở trạng thái chờ duyệt.",
            409,
          );
        }
        // A rejected change leaves the published article as it was.
        nextStatus = isRevision ? "published" : "rejected";
        patch = {
          status: nextStatus,
          published: isRevision,
          rejectionReason: cleanReason,
          pendingRevision: null,
        };
      } else if (action === "hide") {
        if (currentStatus !== "published") {
          throw fail("Chỉ có thể ẩn bài viết đang được xuất bản.", 409);
        }
        nextStatus = "hidden";
        patch = {
          status: "hidden",
          published: false,
          hiddenReason: cleanReason,
        };
      }

      const historyEntry = {
        action,
        fromStatus: currentStatus,
        toStatus: nextStatus,
        version: currentVersion + 1,
        ...(cleanReason ? { reason: cleanReason } : {}),
        by: reviewer,
        at,
      };
      const nextHistory = [
        ...(Array.isArray(existing.reviewHistory)
          ? existing.reviewHistory
          : []),
        historyEntry,
      ].slice(-50);

      const filter = {
        _id: existing._id,
        ...(currentVersion === 1
          ? { $or: [{ version: 1 }, { version: { $exists: false } }] }
          : { version: currentVersion }),
      };
      const updateSet = {
        ...patch,
        version: currentVersion + 1,
        reviewedAt: at,
        reviewedBy: reviewer,
        reviewHistory: nextHistory,
        updatedAt: at,
      };
      const res = await collection.updateOne(filter, { $set: updateSet });
      if (!res.matchedCount) {
        throw fail(
          "Bài viết vừa được cập nhật ở nơi khác. Hãy tải lại trước khi thao tác.",
          409,
        );
      }
      invalidateCountsCache();
      return toPublicDoc({ ...existing, ...updateSet });
    },

    async createPost(body, actor = null) {
      const now = new Date();
      let input = body;
      if (actor) {
        const status = actor.canModerate
          ? ["draft", "pending"].includes(body.status)
            ? body.status
            : "published"
          : body.status === "pending"
            ? "pending"
            : "draft";
        input = {
          ...contentOf(body, actor),
          slug: body.slug,
          source: body.source === "ai" ? "ai" : "admin",
          status,
          authorId: actor.id,
          authorName: actor.name,
          submittedAt: status === "pending" ? now : null,
        };
      }
      const data = validatePostPayload(input);
      let slug = data.slug;
      // `/admin/posts/new` is the page for writing an article.
      if (slug === "new" || (await collection.findOne({ slug }))) {
        slug = `${data.slug.slice(0, 82)}-${Math.random().toString(36).slice(2, 7)}`;
      }
      const doc = {
        _id: slug,
        ...data,
        slug,
        publishedAt:
          data.publishedAt || (data.status === "published" ? now : null),
        createdAt: now,
        updatedAt: now,
      };
      await collection.insertOne(doc);
      invalidateCountsCache();
      return toPublicDoc(doc);
    },

    /**
     * Without `actor` the change is applied as is. Authors who cannot moderate
     * reach only their own articles, and nothing they write goes public before
     * approval: edits to a published article wait in `pendingRevision`.
     */
    async updatePost(idOrSlug, body, actor = null) {
      const existing = await collection.findOne({
        $or: [{ _id: idOrSlug }, { slug: idOrSlug }],
      });
      if (!existing || !mayManage(actor, existing))
        throw fail("Không tìm thấy bài viết.", 404);
      const version = versionOf(existing);
      if (
        body.expectedVersion !== undefined &&
        body.expectedVersion !== null &&
        Number(body.expectedVersion) !== version
      )
        throw fail(STALE_POST, 409);

      const now = new Date();
      const current = resolveBlogStatus(existing);
      let set;
      if (!actor) {
        set = validatePostPayload(body, existing);
      } else if (actor.canModerate) {
        if (existing.pendingRevision)
          throw fail(
            "Bài viết đang có bản sửa chờ duyệt. Hãy duyệt hoặc từ chối bản sửa trước.",
            409,
          );
        set = validatePostPayload(
          {
            ...contentOf(body, actor),
            ...(["draft", "published"].includes(body.status)
              ? { status: body.status }
              : {}),
          },
          existing,
        );
      } else {
        const next = validatePostPayload(contentOf(body, actor), {
          ...existing,
          ...(existing.pendingRevision || {}),
        });
        if (current === "published") {
          set = {
            pendingRevision: {
              ...Object.fromEntries(REVISION_FIELDS.map((k) => [k, next[k]])),
              submittedAt: now,
            },
            submittedAt: now,
            rejectionReason: null,
          };
        } else {
          const status = ["draft", "pending"].includes(body.status)
            ? body.status
            : current === "pending"
              ? "pending"
              : "draft";
          set = {
            ...next,
            status,
            published: false,
            pendingRevision: null,
            ...(status === "pending"
              ? { submittedAt: now, rejectionReason: null, hiddenReason: null }
              : {}),
          };
        }
      }
      if (set.status === "published" && !existing.publishedAt)
        set.publishedAt = now;
      set = {
        ...set,
        slug: existing.slug,
        // A reviewer approves one version; any later edit has to be seen again.
        version: version + 1,
        updatedAt: now,
      };
      const result = await collection.updateOne(
        { _id: existing._id, ...versionFilter(version) },
        { $set: set },
      );
      if (!result.matchedCount) throw fail(STALE_POST, 409);
      invalidateCountsCache();
      return toPublicDoc({ ...existing, ...set });
    },

    async deletePost(idOrSlug, actor = null) {
      const result = await collection.deleteOne({
        $or: [{ _id: idOrSlug }, { slug: idOrSlug }],
        ...(actor && !actor.canModerate ? { authorId: actor.id } : {}),
      });
      if (!result.deletedCount) throw fail("Không tìm thấy bài viết.", 404);
      invalidateCountsCache();
      return { deleted: true };
    },

    async generatePostWithAi(
      env,
      { topic = "", category = "grammar", level = "A2" } = {},
      actor = null,
    ) {
      if (!env.OPENAI_API_KEY)
        throw fail("Chưa cấu hình OpenAI API key để tạo bài viết AI.", 503);
      if (!allowedCategories.includes(category))
        throw fail("Chuyên mục bài viết không hợp lệ.");
      topic = String(topic || "")
        .trim()
        .slice(0, 300);
      level = LEVELS.includes(level) ? level : "A2";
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
      return this.createPost(
        { ...generated, source: "ai", published: true },
        actor,
      );
    },
  };
}
