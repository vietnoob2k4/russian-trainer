import { randomUUID } from "node:crypto";
import { LEVELS } from "../../shared/exercise-types.js";
import { scheduleSm2 } from "../../shared/sm2.js";
import { fold, foundIn } from "../../shared/text-match.js";
import { ownerOf } from "../db/owner.mjs";
import { fail } from "../http/errors.mjs";

const PAGE_SIZE = 30;
const validLevel = (raw, fallback = "A1") => {
  const v = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  return LEVELS.includes(v) ? v : fallback;
};

export function createVocabStore(db, now = Date.now) {
  const col = db.collection("user_vocab");

  function publicCard(doc) {
    const dueMs = doc.dueAt ? new Date(doc.dueAt).getTime() : 0;
    return {
      id: doc.id,
      word: doc.word,
      meaning: doc.meaning,
      phonetic: doc.phonetic || "",
      example: doc.example || "",
      level: doc.level || "A1",
      note: doc.note || "",
      tag: doc.tag || "",
      source: doc.source || "manual",
      easeFactor: doc.easeFactor ?? 2.5,
      repetitions: doc.repetitions ?? 0,
      intervalDays: doc.intervalDays ?? 0,
      dueAt: doc.dueAt || null,
      dueNow: dueMs <= now(),
      mastered: !!doc.mastered,
      lastReviewedAt: doc.lastReviewedAt || null,
      createdAt: doc.createdAt || null,
    };
  }

  return {
    async initialize() {
      await Promise.all([
        col.createIndex({ owner: 1, key: 1 }, { unique: true }),
        col.createIndex({ owner: 1, dueAt: 1 }),
      ]);
    },

    async manage(user, body = {}) {
      if (!user?.id) throw fail("Hãy đăng nhập để dùng sổ từ vựng.", 401);
      const owner = ownerOf(user.id);
      const action = body.action || "list";
      const nowMs = now();

      if (action === "list") {
        const search = typeof body.search === "string" ? body.search : "";
        const level =
          typeof body.level === "string" && LEVELS.includes(body.level)
            ? body.level
            : "";
        const dueOnly = body.dueOnly === true;
        const offset =
          Number.isInteger(body.offset) && body.offset >= 0 ? body.offset : 0;

        const all = await col
          .find({ owner }, { projection: { _id: 0 } })
          .toArray();
        const mapped = all.map((doc) => {
          const dueMs = doc.dueAt ? new Date(doc.dueAt).getTime() : 0;
          return {
            ...publicCard(doc),
            dueNow: dueMs <= nowMs,
          };
        });
        const summary = {
          total: mapped.length,
          due: mapped.filter((c) => c.dueNow).length,
          mastered: mapped.filter((c) => c.mastered).length,
          learning: mapped.filter((c) => !c.mastered).length,
        };
        const filtered = mapped
          .filter(
            (c) =>
              (!level || c.level === level) &&
              (!dueOnly || c.dueNow) &&
              foundIn([c.word, c.meaning, c.example, c.note, c.tag], search),
          )
          .sort((a, b) => {
            if (dueOnly) {
              return (
                new Date(a.dueAt || 0).getTime() -
                new Date(b.dueAt || 0).getTime()
              );
            }
            return (
              new Date(b.createdAt || 0).getTime() -
              new Date(a.createdAt || 0).getTime()
            );
          });
        return {
          cards: filtered.slice(offset, offset + PAGE_SIZE),
          total: filtered.length,
          hasMore: filtered.length > offset + PAGE_SIZE,
          summary,
        };
      }

      if (action === "add") {
        const word =
          typeof body.word === "string" ? body.word.trim().slice(0, 120) : "";
        const meaning =
          typeof body.meaning === "string"
            ? body.meaning.trim().slice(0, 240)
            : "";
        if (!word || !meaning) {
          throw fail("Hãy nhập đầy đủ từ tiếng Nga và nghĩa.");
        }
        const key = fold(word.replace(/\u0301/g, ""));
        const existing = await col.findOne(
          { owner, key },
          { projection: { _id: 0 } },
        );
        if (existing) {
          return { saved: true, existed: true, card: publicCard(existing) };
        }
        const id = randomUUID();
        const ts = new Date(nowMs);
        const doc = {
          _id: `${owner}:${id}`,
          id,
          owner,
          key,
          word,
          meaning,
          phonetic:
            typeof body.phonetic === "string"
              ? body.phonetic.trim().slice(0, 120)
              : "",
          example:
            typeof body.example === "string"
              ? body.example.trim().slice(0, 320)
              : "",
          level: validLevel(body.level, "A1"),
          note:
            typeof body.note === "string" ? body.note.trim().slice(0, 320) : "",
          tag: typeof body.tag === "string" ? body.tag.trim().slice(0, 60) : "",
          source:
            typeof body.source === "string"
              ? body.source.trim().slice(0, 40)
              : "manual",
          easeFactor: 2.5,
          repetitions: 0,
          intervalDays: 0,
          mastered: false,
          dueAt: ts,
          lastReviewedAt: null,
          createdAt: ts,
          updatedAt: ts,
        };
        await col.insertOne(doc);
        const { _id, ...clean } = doc;
        return { saved: true, existed: false, card: publicCard(clean) };
      }

      if (action === "update") {
        const id = typeof body.id === "string" ? body.id.trim() : "";
        const existing = await col.findOne({ owner, id });
        if (!existing) throw fail("Không tìm thấy từ trong sổ từ vựng.", 404);
        const patch = { updatedAt: new Date(nowMs) };
        if (body.word !== undefined) {
          const word =
            typeof body.word === "string" ? body.word.trim().slice(0, 120) : "";
          if (!word) throw fail("Từ tiếng Nga không được để trống.");
          patch.word = word;
          patch.key = fold(word.replace(/\u0301/g, ""));
        }
        if (body.meaning !== undefined) {
          const meaning =
            typeof body.meaning === "string"
              ? body.meaning.trim().slice(0, 240)
              : "";
          if (!meaning) throw fail("Nghĩa không được để trống.");
          patch.meaning = meaning;
        }
        if (body.phonetic !== undefined) {
          patch.phonetic = String(body.phonetic || "")
            .trim()
            .slice(0, 120);
        }
        if (body.example !== undefined) {
          patch.example = String(body.example || "")
            .trim()
            .slice(0, 320);
        }
        if (body.note !== undefined) {
          patch.note = String(body.note || "")
            .trim()
            .slice(0, 320);
        }
        if (body.tag !== undefined) {
          patch.tag = String(body.tag || "")
            .trim()
            .slice(0, 60);
        }
        if (body.level !== undefined) {
          patch.level = validLevel(body.level, existing.level);
        }
        await col.updateOne({ owner, id }, { $set: patch });
        const updated = await col.findOne(
          { owner, id },
          { projection: { _id: 0 } },
        );
        return { saved: true, card: publicCard(updated) };
      }

      if (action === "review") {
        const id = typeof body.id === "string" ? body.id.trim() : "";
        const quality = Number(body.quality);
        if (![1, 3, 4, 5].includes(quality)) {
          throw fail("Mức đánh giá SM-2 không hợp lệ.");
        }
        const existing = await col.findOne({ owner, id });
        if (!existing) throw fail("Không tìm thấy thẻ từ vựng.", 404);
        const next = scheduleSm2(existing, quality, nowMs);
        await col.updateOne(
          { owner, id },
          { $set: { ...next, updatedAt: new Date(nowMs) } },
        );
        const updated = await col.findOne(
          { owner, id },
          { projection: { _id: 0 } },
        );
        return { saved: true, card: publicCard(updated) };
      }

      if (action === "delete") {
        const id = typeof body.id === "string" ? body.id.trim() : "";
        const res = await col.deleteOne({ owner, id });
        if (!res.deletedCount) {
          throw fail("Không tìm thấy từ cần xóa.", 404);
        }
        return { deleted: true, id };
      }

      throw fail("Thao tác sổ từ vựng không hợp lệ.");
    },
  };
}
