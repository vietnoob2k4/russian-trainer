import { ai } from "../ai/openai-client.mjs";

const MAX_ANALYZE = 400;
const TIMEOUT_MS = 20000;

const PREPOSITION_CASES = {
  в: "Cách 4 (chỉ hướng) / Cách 6 (chỉ nơi chốn)",
  во: "Cách 4 (chỉ hướng) / Cách 6 (chỉ nơi chốn)",
  на: "Cách 4 (chỉ hướng) / Cách 6 (chỉ nơi chốn)",
  с: "Cách 2 (từ) / Cách 5 (cùng với)",
  со: "Cách 2 (từ) / Cách 5 (cùng với)",
  к: "Cách 3 (đến chỗ ai)",
  ко: "Cách 3 (đến chỗ ai)",
  по: "Cách 3 (dọc theo / qua)",
  у: "Cách 2 (ở chỗ / của ai)",
  из: "Cách 2 (từ bên trong)",
  от: "Cách 2 (từ ai/cái gì)",
  до: "Cách 2 (đến / trước khi)",
  для: "Cách 2 (dành cho)",
  без: "Cách 2 (không có)",
  о: "Cách 6 (về điều gì)",
  об: "Cách 6 (về điều gì)",
  обо: "Cách 6 (về điều gì)",
  при: "Cách 6 (khi / tại)",
  за: "Cách 4 (vì / ra sau) / Cách 5 (ở phía sau)",
  под: "Cách 4 (xuống dưới) / Cách 5 (ở dưới)",
  над: "Cách 5 (ở phía trên)",
  между: "Cách 5 (giữa)",
  через: "Cách 4 (băng qua / sau khoảng thời gian)",
  про: "Cách 4 (về — khẩu ngữ)",
};

const SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    translation: { type: "string" },
    tokens: {
      type: "array",
      items: {
        type: "object",
        properties: {
          word: { type: "string" },
          role: { type: "string" },
          grammar: { type: "string" },
          meaning: { type: "string" },
        },
        required: ["word", "role", "grammar", "meaning"],
        additionalProperties: false,
      },
    },
    tip: { type: "string" },
  },
  required: ["summary", "translation", "tokens", "tip"],
  additionalProperties: false,
};

function guessToken(raw, prevLower) {
  const clean = raw.replace(/[.,!?;:"'«»()[\]]+/g, "");
  const lower = clean.toLowerCase();
  if (!lower) return null;
  if (Object.hasOwn(PREPOSITION_CASES, lower)) {
    return {
      word: clean,
      role: "Giới từ",
      grammar: PREPOSITION_CASES[lower],
      meaning: "Xem cách của danh từ đứng ngay sau.",
    };
  }
  const prepNote = prevLower && PREPOSITION_CASES[prevLower];
  if (/(ать|ять|еть|ить|ти|ться)$/.test(lower)) {
    return {
      word: clean,
      role: "Động từ (nguyên thể)",
      grammar: lower.endsWith("ся")
        ? "Động từ phản thân"
        : "Động từ nguyên mẫu",
      meaning: prepNote || "Hành động / trạng thái.",
    };
  }
  if (/(л|ла|ло|ли)$/.test(lower) && lower.length > 2) {
    const g = lower.endsWith("ла")
      ? "Giống cái"
      : lower.endsWith("ло")
        ? "Trung tính"
        : lower.endsWith("ли")
          ? "Số nhiều"
          : "Giống đực";
    return {
      word: clean,
      role: "Động từ (quá khứ)",
      grammar: `Thì quá khứ · ${g}`,
      meaning: "Thường kết thúc bằng -л/-ла/-ло/-ли.",
    };
  }
  if (/(ой|ый|ий|ая|яя|ое|ее|ые|ие)$/.test(lower) && lower.length > 3) {
    return {
      word: clean,
      role: "Tính từ / Đại từ tính từ",
      grammar: "Hòa hợp giống/số/cách với danh từ",
      meaning: prepNote || "Mô tả tính chất.",
    };
  }
  if (/(о|е)$/.test(lower) && lower.length > 2) {
    return {
      word: clean,
      role: "Danh từ (trung tính) / Trạng từ",
      grammar: prepNote || "Đuôi -о/-е (có thể là cách 6 nếu đứng sau в/на/о)",
      meaning: "Kiểm tra ngữ cảnh câu.",
    };
  }
  if (/(а|я)$/.test(lower) && lower.length > 2) {
    return {
      word: clean,
      role: "Danh từ (giống cái)",
      grammar: prepNote || "Thường giống cái (hoặc cách 2 số ít giống đực)",
      meaning: "Kiểm tra vị trí trong câu.",
    };
  }
  if (/(у|ю)$/.test(lower) && lower.length > 2) {
    return {
      word: clean,
      role: "Danh từ / Động từ",
      grammar:
        prepNote || "Cách 4 giống cái / Cách 3 giống đực / Ngôi я hiện tại",
      meaning: "Xác định theo chủ ngữ.",
    };
  }
  if (/(ом|ем|ём|ой|ей|ами|ями)$/.test(lower) && lower.length > 3) {
    return {
      word: clean,
      role: "Danh từ / Tính từ",
      grammar: prepNote || "Dấu hiệu Cách 5 (tạo cách)",
      meaning: "Thường dùng với с, за, под, над hoặc nghề nghiệp.",
    };
  }
  return {
    word: clean,
    role: "Từ vựng",
    grammar: prepNote || "Dạng cơ bản / Cách 1 hoặc 4 bất động",
    meaning: "Kiểm tra đuôi từ và giới từ đi kèm.",
  };
}

export function analyzeOffline(sentence) {
  const words = sentence.split(/\s+/).filter(Boolean).slice(0, 18);
  const tokens = [];
  let prev = "";
  for (const raw of words) {
    const t = guessToken(raw, prev);
    if (t) {
      tokens.push(t);
      prev = t.word.toLowerCase();
    }
  }
  const hasPrep = tokens.some((t) => t.role === "Giới từ");
  return {
    mode: "analyze",
    source: sentence,
    engine: "offline",
    translation: "",
    summary: `Phân tích nhanh ${tokens.length} từ tiếng Nga (ngoại tuyến).`,
    tokens,
    tip: hasPrep
      ? "Mẹo: chú ý các giới từ đã tô đậm — chúng quyết định trực tiếp cách (падеж) của danh từ ngay sau."
      : "Mẹo: khi máy chủ có OPENAI_API_KEY, Masha sẽ phân tích sâu toàn bộ chia cách, thể động từ và dịch tự nhiên.",
  };
}

export async function analyzeSentence(text, env = {}) {
  const sentence = String(text || "")
    .trim()
    .slice(0, MAX_ANALYZE);
  if (!sentence || !/\p{Script=Cyrillic}/u.test(sentence)) {
    throw new Error("Hãy nhập ít nhất một câu tiếng Nga (chữ Kirin).");
  }
  if (!env.OPENAI_API_KEY) return analyzeOffline(sentence);
  try {
    const data = await ai(
      env,
      `You are a Russian grammar tutor for Vietnamese learners. Analyze the Russian sentence word by word in Vietnamese (with full diacritics). Keep each field concise.`,
      { sentence },
      SCHEMA,
      { timeoutMs: TIMEOUT_MS },
    );
    return { mode: "analyze", source: sentence, engine: "ai", ...data };
  } catch {
    return analyzeOffline(sentence);
  }
}
