import { randomUUID } from "node:crypto";

const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });

export const FEEDBACK_CATEGORIES = ["lesson", "feature", "bug", "other"];

function foldText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}

export function createFeedbackStore(db, now = Date.now) {
  const feedbacks = db.collection("feedbacks");

  return {
    async initialize() {
      await feedbacks.createIndex({ createdAt: -1 });
    },

    async submit(body, user = null) {
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw fail("Dữ liệu góp ý không hợp lệ.", 400);
      }
      const category = FEEDBACK_CATEGORIES.includes(body.category)
        ? body.category
        : "other";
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

      const doc = {
        id: randomUUID(),
        category,
        message,
        ...(contact ? { contact } : {}),
        page,
        status: "new",
        ...(user?.id ? { userId: user.id, username: user.username || "" } : {}),
        createdAt: new Date(now()),
      };
      await feedbacks.insertOne(doc);
      return {
        saved: true,
        feedback: {
          id: doc.id,
          category: doc.category,
          createdAt: doc.createdAt,
        },
      };
    },

    async countDocuments(filter = {}) {
      return feedbacks.countDocuments(filter);
    },

    async listAdmin({
      state = "all",
      category = "",
      search = "",
      sort = "NEWEST",
      offset = 0,
      limit = 20,
    }) {
      const safeOffset =
        Number.isInteger(offset) && offset >= 0 && offset <= 1000000
          ? offset
          : 0;
      const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
      const all = await feedbacks
        .find({}, { projection: { _id: 0 } })
        .toArray();

      const tabCounts = {
        all: all.length,
        new: all.filter((f) => f.status !== "done").length,
        done: all.filter((f) => f.status === "done").length,
      };

      const term = foldText(search);
      const filtered = all.filter((item) => {
        if (state === "new" && item.status !== "new") return false;
        if (state === "done" && item.status !== "done") return false;
        if (
          FEEDBACK_CATEGORIES.includes(category) &&
          item.category !== category
        )
          return false;
        if (term) {
          const hay = foldText(
            [item.message, item.contact, item.username, item.page]
              .filter(Boolean)
              .join(" "),
          );
          if (!hay.includes(term)) return false;
        }
        return true;
      });

      filtered.sort((a, b) => {
        if (sort === "OLDEST") {
          return (
            new Date(a.createdAt || 0).getTime() -
            new Date(b.createdAt || 0).getTime()
          );
        }
        if (sort === "STATUS_NEW_FIRST") {
          if (a.status !== b.status) return a.status === "new" ? -1 : 1;
        }
        return (
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
        );
      });

      const rows = filtered.slice(safeOffset, safeOffset + safeLimit);
      return {
        rows,
        total: filtered.length,
        hasMore: safeOffset + rows.length < filtered.length,
        tabCounts,
      };
    },

    async updateStatus(id, status) {
      if (!["new", "done"].includes(status))
        throw fail("Trạng thái góp ý không hợp lệ.", 400);
      const res = await feedbacks.updateOne(
        { id },
        { $set: { status, updatedAt: new Date(now()) } },
      );
      if (!res.matchedCount) throw fail("Không tìm thấy góp ý.", 404);
      const updated = await feedbacks.findOne(
        { id },
        { projection: { _id: 0 } },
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
