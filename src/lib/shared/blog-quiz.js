import { DAILY_VOCAB } from "./blog-daily-vocab.js";
import { THEME_VOCAB } from "./blog-theme-vocab.js";

function hashText(text) {
  let h = 2166136261;
  const s = String(text || "");
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickFrom(pool, seed, count) {
  const copy = [...pool];
  let s = seed >>> 0;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

function allVocabEntries() {
  const themeWords = Object.entries(THEME_VOCAB).flatMap(([theme, data]) =>
    (data.words || []).map((w) => ({ ...w, theme })),
  );
  return [...DAILY_VOCAB.map((w) => ({ ...w, theme: "daily" })), ...themeWords];
}

function levelPrefix(level) {
  const s = String(level || "A1").toUpperCase();
  if (s.startsWith("B") || s.startsWith("C")) return "B";
  if (s.startsWith("A2")) return "A2";
  return "A1";
}

/**
 * Generates a deterministic 4-question mini-quiz for any blog article using
 * built-in stress-marked Russian vocabulary matched by level/theme.
 */
export function buildBlogQuiz(post, count = 4) {
  const all = allVocabEntries();
  if (all.length < 4) return [];
  const targetPrefix = levelPrefix(post?.level);
  const seed = hashText(
    `${post?.slug || ""}:${post?.level || ""}:${post?.category || ""}`,
  );
  const levelPool = all.filter((w) =>
    targetPrefix === "B"
      ? w.level === "B1+" || w.level === "B1" || w.level === "B2"
      : w.level === targetPrefix,
  );
  const pool = levelPool.length >= count ? levelPool : all;
  const targets = pickFrom(pool, seed, Math.min(Math.max(count, 3), 5));

  return targets.map((item, idx) => {
    const distractors = pickFrom(
      all.filter((w) => w.word !== item.word && w.meaningVi !== item.meaningVi),
      seed + idx * 97 + 13,
      3,
    );
    const options = pickFrom(
      [item, ...distractors],
      seed + idx * 31 + 7,
      4,
    ).map((opt) => ({
      word: opt.word,
      meaningVi: opt.meaningVi,
      meaningRu: opt.meaningRu || opt.meaningVi,
    }));
    return {
      id: `${post?.slug || "post"}-q${idx}`,
      word: item.word,
      phonetic: item.phonetic || "",
      example: item.example || "",
      exampleRu: item.exampleRu || "",
      level: item.level || "A1",
      answer: item.word,
      meaningVi: item.meaningVi,
      meaningRu: item.meaningRu || item.meaningVi,
      options,
    };
  });
}
