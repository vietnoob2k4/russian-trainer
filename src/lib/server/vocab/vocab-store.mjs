import { randomUUID } from "node:crypto";
import { parseTabularText } from "../../shared/csv-parse.js";
import { LEVELS } from "../../shared/exercise-types.js";
import { scheduleSm2 } from "../../shared/sm2.js";
import { fold, foundIn } from "../../shared/text-match.js";
import { csvCell } from "../admin/csv.mjs";
import { ownerOf } from "../db/owner.mjs";
import { fail } from "../http/errors.mjs";

const MAX_IMPORT = 500;
const HEADER_KEYS = new Set(["word", "tu", "front", "russian", "term"]);

function parseImportRows(body) {
  if (Array.isArray(body.items)) {
    return body.items.slice(0, MAX_IMPORT).map((item) => ({
      word: item?.word ?? item?.front ?? "",
      meaning: item?.meaning ?? item?.back ?? "",
      phonetic: item?.phonetic ?? "",
      example: item?.example ?? "",
      level: item?.level ?? "A1",
      note: item?.note ?? "",
      tag: item?.tag ?? item?.tags ?? "",
    }));
  }
  const text = typeof body.text === "string" ? body.text : "";
  if (!text.trim()) throw fail("Chưa có dữ liệu CSV/TSV hoặc JSON để nhập.");
  if (text.trim().startsWith("[")) {
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw fail("JSON danh sách từ vựng không hợp lệ.");
    }
    if (!Array.isArray(parsed)) throw fail("JSON phải là một mảng từ vựng.");
    return parseImportRows({ items: parsed });
  }
  const rows = parseTabularText(text);
  if (!rows.length) return [];
  const firstFold = fold(rows[0][0] || "");
  const hasHeader = HEADER_KEYS.has(firstFold);
  const start = hasHeader ? 1 : 0;
  return rows.slice(start, start + MAX_IMPORT).map((cols) => ({
    word: cols[0] || "",
    meaning: cols[1] || "",
    phonetic: cols[2] || "",
    example: cols[3] || "",
    level: cols[4] || "A1",
    note: cols[5] || "",
    tag: cols[6] || "",
  }));
}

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

    async dueCountsByUser(nowMs = now()) {
      const due = await col
        .find(
          { dueAt: { $lte: new Date(nowMs) } },
          { projection: { userId: 1 } },
        )
        .toArray();
      const map = new Map();
      for (const doc of due) {
        const userId = String(doc.userId || "");
        if (!userId) continue;
        map.set(userId, (map.get(userId) || 0) + 1);
      }
      return map;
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
          userId: user.id,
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

      if (action === "export") {
        const all = await col
          .find({ owner }, { projection: { _id: 0 } })
          .toArray();
        const header = [
          "word",
          "meaning",
          "phonetic",
          "example",
          "level",
          "note",
          "tag",
        ];
        const lines = [
          header.map(csvCell).join(","),
          ...all.map((doc) =>
            [
              doc.word || "",
              doc.meaning || "",
              doc.phonetic || "",
              doc.example || "",
              doc.level || "A1",
              doc.note || "",
              doc.tag || "",
            ]
              .map(csvCell)
              .join(","),
          ),
        ];
        return {
          filename: "russo-vocab-anki.csv",
          count: all.length,
          csv: `\uFEFF${lines.join("\r\n")}`,
        };
      }

      if (action === "import") {
        const rows = parseImportRows(body);
        const existingDocs = await col
          .find({ owner }, { projection: { key: 1 } })
          .toArray();
        const seen = new Set(existingDocs.map((d) => d.key));
        let imported = 0;
        let skipped = 0;
        const ts = new Date(nowMs);
        for (const item of rows) {
          const word = String(item.word || "")
            .trim()
            .slice(0, 120);
          const meaning = String(item.meaning || "")
            .trim()
            .slice(0, 240);
          if (!word || !meaning) {
            skipped += 1;
            continue;
          }
          const key = fold(word.replace(/\u0301/g, ""));
          if (!key || seen.has(key)) {
            skipped += 1;
            continue;
          }
          seen.add(key);
          const id = randomUUID();
          await col.insertOne({
            _id: `${owner}:${id}`,
            id,
            owner,
            userId: user.id,
            key,
            word,
            meaning,
            phonetic: String(item.phonetic || "")
              .trim()
              .slice(0, 120),
            example: String(item.example || "")
              .trim()
              .slice(0, 320),
            level: validLevel(item.level, "A1"),
            note: String(item.note || "")
              .trim()
              .slice(0, 320),
            tag: String(item.tag || "import")
              .trim()
              .slice(0, 60),
            source: "import",
            easeFactor: 2.5,
            repetitions: 0,
            intervalDays: 0,
            mastered: false,
            dueAt: ts,
            lastReviewedAt: null,
            createdAt: ts,
            updatedAt: ts,
          });
          imported += 1;
        }
        return { imported, skipped, total: rows.length };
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
