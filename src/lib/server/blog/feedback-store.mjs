import { randomUUID } from "node:crypto";
import { escapeRegex, fold as foldText } from "../../shared/text-match.js";
import { fail } from "../http/errors.mjs";
import { limitOf, offsetOf } from "../http/paging.mjs";

export const FEEDBACK_CATEGORIES = [
  "lesson",
  "exam",
  "feature",
  "bug",
  "report",
  "other",
];
export const FEEDBACK_KINDS = ["feedback", "report"];

function primarySenderRole(user) {
  if (!user) return "";
  const roles = user.roles || [];
  const staff = roles.find((r) => r.code !== "student");
  if (staff) return staff.name || staff.code || "";
  return roles[0]?.name || roles[0]?.code || "student";
}

export function createFeedbackStore(db, now = Date.now) {
  const feedbacks = db.collection("feedbacks");

  return {
    async initialize() {
      await Promise.all([
        feedbacks.createIndex({ createdAt: -1 }),
        feedbacks.createIndex({ status: 1, createdAt: -1 }),
        feedbacks.createIndex({ userId: 1, createdAt: -1 }),
        feedbacks.createIndex({ searchText: 1 }),
      ]);
    },

    async submit(body, user = null) {
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw fail("Dữ liệu góp ý không hợp lệ.", 400);
      }
      const category = FEEDBACK_CATEGORIES.includes(body.category)
        ? body.category
        : "other";
      const kind = FEEDBACK_KINDS.includes(body.kind)
        ? body.kind
        : category === "bug" || category === "report"
          ? "report"
          : "feedback";
      const title =
        typeof body.title === "string" ? body.title.trim().slice(0, 140) : "";
      const message =
        typeof body.message === "string" ? body.message.trim() : "";
      if (message.length < 3 || message.length > 1000) {
        throw fail("Nội dung góp ý cần từ 3 đến 1000 ký tự.", 400);
      }
      const contact =
        typeof body.contact === "string"
          ? body.contact.trim().slice(0, 120)
          : "";
      const page =
        typeof body.page === "string" ? body.page.trim().slice(0, 120) : "/";
      const senderRole = primarySenderRole(user);

      const searchText = foldText(
        [title, message, contact, user?.username, senderRole, page]
          .filter(Boolean)
          .join(" "),
      );
      const id = randomUUID();
      const doc = {
        _id: id,
        id,
        kind,
        category,
        ...(title ? { title } : {}),
        message,
        ...(contact ? { contact } : {}),
        page,
        status: "new",
        searchText,
        ...(user?.id
          ? {
              userId: user.id,
              username: user.username || "",
              senderRole,
            }
          : {}),
        createdAt: new Date(now()),
      };
      await feedbacks.insertOne(doc);
      return {
        saved: true,
        feedback: {
          id: doc.id,
          kind: doc.kind,
          category: doc.category,
          title: doc.title || "",
          message: doc.message,
          page: doc.page,
          status: doc.status,
          senderRole: doc.senderRole || "",
          createdAt: doc.createdAt,
        },
      };
    },

    async countDocuments(filter = {}) {
      return feedbacks.countDocuments(filter);
    },

    async listMine(
      user,
      { state = "all", search = "", offset = 0, limit = 20 } = {},
    ) {
      if (!user?.id) throw fail("Hãy đăng nhập để tiếp tục.", 401);
      const safeOffset = offsetOf(offset);
      const safeLimit = limitOf(limit, 20, 100);
      const baseQuery = { userId: user.id };
      const term = foldText(search);
      const filterQuery = {
        ...baseQuery,
        ...(state === "new" ? { status: "new" } : {}),
        ...(state === "done" ? { status: "done" } : {}),
      };
      const dbQuery = term
        ? {
            ...filterQuery,
            $or: [
              { searchText: { $regex: escapeRegex(term) } },
              { searchText: { $exists: false } },
            ],
          }
        : filterQuery;

      const [countsFacet, docs] = await Promise.all([
        feedbacks
          .aggregate([
            { $match: baseQuery },
            { $group: { _id: "$status", count: { $sum: 1 } } },
          ])
          .toArray(),
        term
          ? feedbacks
              .find(dbQuery, { projection: { _id: 0 } })
              .sort({ createdAt: -1 })
              .toArray()
          : feedbacks
              .find(dbQuery, { projection: { _id: 0 } })
              .sort({ createdAt: -1 })
              .skip(safeOffset)
              .limit(safeLimit)
              .toArray(),
      ]);

      let totalAll = 0;
      let doneCount = 0;
      for (const row of countsFacet) {
        totalAll += row.count || 0;
        if (row._id === "done") doneCount = row.count || 0;
      }
      const tabCounts = {
        all: totalAll,
        new: totalAll - doneCount,
        done: doneCount,
      };

      if (!term) {
        const total =
          state === "new"
            ? countsFacet.find((r) => r._id === "new")?.count || 0
            : state === "done"
              ? doneCount
              : totalAll;
        const rows = docs.map(({ searchText: _s, ...rest }) => rest);
        return {
          rows,
          total,
          hasMore: safeOffset + rows.length < total,
          tabCounts,
        };
      }

      const filtered = docs.filter((item) =>
        typeof item.searchText === "string"
          ? item.searchText.includes(term)
          : foldText(
              [item.title, item.message, item.page, item.adminReply]
                .filter(Boolean)
                .join(" "),
            ).includes(term),
      );
      const rows = filtered
        .slice(safeOffset, safeOffset + safeLimit)
        .map(({ searchText: _s, ...rest }) => rest);
      return {
        rows,
        total: filtered.length,
        hasMore: safeOffset + rows.length < filtered.length,
        tabCounts,
      };
    },

    async listAdmin({
      state = "all",
      category = "",
      search = "",
      sort = "NEWEST",
      offset = 0,
      limit = 20,
    }) {
      const safeOffset = offsetOf(offset);
      const safeLimit = limitOf(limit, 20, 100);
      const term = foldText(search);
      const filterQuery = {
        ...(state === "new" ? { status: "new" } : {}),
        ...(state === "done" ? { status: "done" } : {}),
        ...(FEEDBACK_CATEGORIES.includes(category) ? { category } : {}),
      };
      const dbQuery = term
        ? {
            ...filterQuery,
            $or: [
              { searchText: { $regex: escapeRegex(term) } },
              { searchText: { $exists: false } },
            ],
          }
        : filterQuery;
      const sortSpec =
        sort === "OLDEST"
          ? { createdAt: 1 }
          : sort === "STATUS_NEW_FIRST"
            ? { status: -1, createdAt: -1 }
            : { createdAt: -1 };

      const [countsFacet, docs, exactTotal] = await Promise.all([
        feedbacks
          .aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
          .toArray(),
        term
          ? feedbacks
              .find(dbQuery, { projection: { _id: 0 } })
              .sort(sortSpec)
              .toArray()
          : feedbacks
              .find(dbQuery, { projection: { _id: 0 } })
              .sort(sortSpec)
              .skip(safeOffset)
              .limit(safeLimit)
              .toArray(),
        term ? Promise.resolve(null) : feedbacks.countDocuments(filterQuery),
      ]);

      let totalAll = 0;
      let doneCount = 0;
      for (const row of countsFacet) {
        totalAll += row.count || 0;
        if (row._id === "done") doneCount = row.count || 0;
      }
      const tabCounts = {
        all: totalAll,
        new: totalAll - doneCount,
        done: doneCount,
      };

      if (!term) {
        const rows = docs.map(({ searchText: _s, ...rest }) => rest);
        return {
          rows,
          total: exactTotal,
          hasMore: safeOffset + rows.length < exactTotal,
          tabCounts,
        };
      }

      const filtered = docs.filter((item) =>
        typeof item.searchText === "string"
          ? item.searchText.includes(term)
          : foldText(
              [
                item.title,
                item.message,
                item.contact,
                item.username,
                item.senderRole,
                item.page,
                item.adminReply,
              ]
                .filter(Boolean)
                .join(" "),
            ).includes(term),
      );
      const rows = filtered
        .slice(safeOffset, safeOffset + safeLimit)
        .map(({ searchText: _s, ...rest }) => rest);
      return {
        rows,
        total: filtered.length,
        hasMore: safeOffset + rows.length < filtered.length,
        tabCounts,
      };
    },

    async updateStatus(id, status, adminReply) {
      if (!["new", "done"].includes(status))
        throw fail("Trạng thái góp ý không hợp lệ.", 400);
      const ts = new Date(now());
      const $set = { status, updatedAt: ts };
      if (typeof adminReply === "string") {
        const cleanReply = adminReply.trim().slice(0, 500);
        if (cleanReply) {
          $set.adminReply = cleanReply;
          $set.repliedAt = ts;
        }
      }
      const existing = await feedbacks.findOne({ id });
      if (!existing) throw fail("Không tìm thấy góp ý.", 404);
      const nextReply =
        typeof adminReply === "string"
          ? adminReply.trim().slice(0, 500) || existing.adminReply || ""
          : existing.adminReply || "";
      $set.searchText = foldText(
        [
          existing.title,
          existing.message,
          existing.contact,
          existing.username,
          existing.senderRole,
          existing.page,
          nextReply,
        ]
          .filter(Boolean)
          .join(" "),
      );
      await feedbacks.updateOne({ id }, { $set });
      const updated = await feedbacks.findOne(
        { id },
        { projection: { _id: 0, searchText: 0 } },
      );
      return { feedback: updated };
    },

    async remove(id) {
      const res = await feedbacks.deleteOne({ id });
      if (!res.deletedCount) throw fail("Không tìm thấy góp ý.", 404);
      return { deleted: true };
    },
  };
}
