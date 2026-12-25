import { getSeedBlogDocuments } from "../../shared/blog-seed-catalog.js";
import { cefrDetails } from "../../shared/cefr-details.js";
import { DAILY_VOCAB } from "../../shared/blog-daily-vocab.js";
import {
  canUseStudyRoutes,
  hasPermissions,
  isStudyPathname,
} from "../../shared/permissions.js";
import { createBagOfWords, fold, wordsOf } from "./bag-of-words.mjs";
import { phrasebook, topics } from "./knowledge.mjs";
import { directionOf, MAX_TRANSLATION } from "./translator.mjs";
import { analyzeSentence } from "./analyzer.mjs";
import { runRoleplay } from "./roleplay.mjs";

const MAX_TEXT = 400;
const ARTICLES_MS = 5 * 60 * 1000;
// Below these marks a guess is wrong more often than right (see the questions
// in tests/assistant.test.mjs, which these numbers were tuned on).
const TOPIC_MARK = 0.42;
const SURE_MARK = 0.6;
const ARTICLE_COVERAGE = 0.6;
const ARTICLE_SCORE = 0.12;
const PHRASE_SCORE = 0.55;
const PASS_SCORE = 80;
const LEVELS = Object.keys(cefrDetails);

const topicOf = new Map(topics.map((topic) => [topic.tag, topic]));
const topicBag = createBagOfWords(
  topics.flatMap((topic) =>
    [...topic.title, ...topic.ask].map((text) => ({
      text,
      topic,
      group: topic.tag,
    })),
  ),
);

/** Topics by how well one example and the topic's whole vocabulary fit. */
function topicsFor(text) {
  const marks = new Map();
  for (const { document, score, coverage } of topicBag.search(text, 60)) {
    const mark = score * 0.6 + coverage * 0.4;
    if (mark > (marks.get(document.topic)?.mark || 0))
      marks.set(document.topic, { topic: document.topic, mark });
  }
  return [...marks.values()].sort((a, b) => b.mark - a.mark);
}
const phraseBag = createBagOfWords(
  [
    ...phrasebook.map(([vi, ru, sound]) => ({ vi, ru, sound })),
    ...DAILY_VOCAB.map((v) => ({
      vi: v.meaningVi.toLowerCase(),
      ru: v.word,
      sound: v.phonetic.replaceAll("/", ""),
      example: v.example,
    })),
  ].flatMap((phrase) => [
    ...phrase.vi.split(/[,:]/).map((text) => ({ text, phrase })),
    { text: phrase.ru, phrase },
  ]),
);

// "… tiếng Nga là gì", "dịch …", "как по-русски …": the rest is the phrase.
const ASKS_FOR_PHRASE =
  /tieng nga (la gi|noi|viet|goi|dich)|(noi|dich|viet) .*tieng nga|(^| )dich (tu|cau|giup)|nghia (la|gi)|как (сказать|будет|переводится)|перевод|переведи|что (значит|означает)|как по (русски|вьетнамски)/;
const PHRASE_FRAME =
  /(?<!\p{L})(trong |sang |bang )?tieng nga(?!\p{L})|(?<!\p{L})(co |cua )?nghia( la)?( gi)?(?!\p{L})|(?<!\p{L})(noi|viet|goi|doc|dich|tu|cau|giup)(?!\p{L})|(?<!\p{L})(la gi|the nao|nhu the nao|ra sao|la|gi|sao)$|(?<!\p{L})(как|сказать|будет|слово|переводится|по русски|по вьетнамски|перевод|переведи|что значит|что означает)(?!\p{L})/gu;

// "anh" is also a pronoun, so the word bag cannot tell this by itself.
const OTHER_LANGUAGE =
  /(?<!\p{L})tieng (anh|trung|han|nhat|phap|duc|thai)(?!\p{L})|(английск|китайск|корейск|японск|французск|немецк)/u;

/** Levels named in the text, with Cyrillic letters turned into Latin ones. */
const LEVEL = /(?<![\p{L}\p{N}])([abcавс])([12])(?![\p{L}\p{N}])/giu;
const CYRILLIC_LEVELS = { а: "a", в: "b", с: "c" };
const latinLevels = (text) =>
  text.replace(LEVEL, (_, letter, number) => {
    const small = letter.toLowerCase();
    return (CYRILLIC_LEVELS[small] || small) + number;
  });

function shorten(text, max = 300) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
  return end > max / 2 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`;
}

/** One entry per section, in both languages, so an answer can quote it. */
function indexArticles(posts) {
  const bag = createBagOfWords(
    posts.flatMap((post) => {
      const vi = post.sectionsVi || [];
      const ru = post.sectionsRu || [];
      return Array.from(
        { length: Math.max(vi.length, ru.length, 1) },
        (_, i) => ({
          post,
          group: post.slug,
          section: [vi[i] || ru[i], ru[i] || vi[i]],
          parts: [
            [post.titleVi, 3],
            [post.titleRu, 3],
            [post.excerptVi, 1.5],
            [post.excerptRu, 1.5],
            ...[vi[i], ru[i]]
              .filter(Boolean)
              .flatMap((section) => [
                [section.heading, 2],
                ...(section.paragraphs || []).map((text) => [text, 1]),
                ...(section.examples || []).map((row) => [row.join(" "), 0.6]),
              ]),
          ],
        }),
      );
    }),
  );
  return { bag, bySlug: new Map(posts.map((post) => [post.slug, post])) };
}

/**
 * The bag-of-words helper. It only ever repeats what the knowledge base and
 * the published articles say, and says so when nothing fits.
 */
export function createAssistant({ now = Date.now } = {}) {
  let articles = indexArticles(getSeedBlogDocuments());
  let loadedAt = -Infinity;

  async function loadArticles(blog) {
    if (!blog || now() - loadedAt < ARTICLES_MS) return;
    loadedAt = now();
    try {
      const { posts } = await blog.listPublic({ limit: 200 });
      articles = indexArticles(posts);
    } catch {
      /* The previous articles still answer most questions. */
    }
  }

  /** `text` may be empty: that opens the conversation. */
  async function answer({
    text: typed,
    lang,
    user,
    blog,
    store,
    profile,
    translates = true,
  }) {
    await loadArticles(blog);
    const text = latinLevels(typed);
    const ru = lang === "ru" ? 1 : 0;
    const say = (vi, russian) => (ru ? russian : vi);

    function linkOf(link) {
      if (typeof link === "string") {
        const post = articles.bySlug.get(link);
        if (!post) return null;
        const title = [post.titleVi, post.titleRu || post.titleVi][ru];
        return { href: `/blog/${post.slug}`, label: title, article: true };
      }
      const [href, label, needs] = link;
      const allowed =
        needs === "signed-in"
          ? !!user
          : needs === "guest"
            ? !user
            : needs
              ? hasPermissions(user, [needs])
              : !isStudyPathname(href) || canUseStudyRoutes(user);
      return allowed ? { href, label: label[ru] } : null;
    }
    const titlesOf = (tags) =>
      tags
        .map((tag) => topicOf.get(tag))
        .filter((topic) => user || !["progress"].includes(topic.tag))
        .map((topic) => topic.title[ru]);
    const reply = (message, { links = [], next = [], tag } = {}) => ({
      text: message,
      links: links.map(linkOf).filter(Boolean),
      suggestions: titlesOf(next).slice(0, 3),
      tag,
    });

    const levelText = (level) => {
      const d = cefrDetails[level];
      const list = (rows) => rows.map((row) => `• ${row[ru]}`).join("\n");
      return `${level} – ${d.exam[ru]}, ${d.words[ru]}.\n${d.summary[ru]}\n${say("Ngữ pháp cần nắm:", "Грамматика:")}\n${list(d.grammar)}\n${say("Mẹo:", "Совет:")} ${d.tip[ru]}`;
    };
    const articlesFor = (level) =>
      [...articles.bySlug.values()]
        .filter((p) => p.level?.startsWith(level) && p.category === "grammar")
        .slice(0, 2)
        .map((p) => p.slug);
    const statsOf = async () =>
      user && canUseStudyRoutes(user) && store?.getStats
        ? store.getStats().catch(() => null)
        : null;

    const runs = {
      level: async ({ level }) => ({
        text: levelText(level),
        links: articlesFor(level),
      }),
      async progress() {
        const stats = await statsOf();
        if (!stats)
          return {
            text: user
              ? say(
                  "Tài khoản này không có kết quả học tập để mình xem.",
                  "У этого аккаунта нет учебных результатов.",
                )
              : say(
                  "Bạn đăng nhập rồi hỏi lại nhé, khi đó mình mới xem được kết quả của bạn.",
                  "Войдите в аккаунт, и я покажу ваши результаты.",
                ),
            links: [["/login", ["Đăng nhập", "Войти"], "guest"]],
          };
        if (!stats.totalCount)
          return {
            text: say(
              "Bạn chưa làm bài nào. Làm thử một bài luyện tập để mình có dữ liệu tư vấn nhé!",
              "Вы ещё не прошли ни одного теста. Попробуйте тренировку, и я смогу дать совет.",
            ),
            links: [["/practice", ["Mở phần luyện tập", "Открыть тренировку"]]],
          };
        const done = stats.levelStats
          .filter((row) => row.count)
          .map((row) =>
            say(
              `• ${row.level}: ${row.count} bài, cao nhất ${row.best}/100`,
              `• ${row.level}: попыток — ${row.count}, лучший балл ${row.best}/100`,
            ),
          );
        return {
          text: `${say(
            `Bạn đã làm ${stats.totalCount} bài trong ${stats.activeDays} ngày, điểm trung bình ${stats.averageScore}/100.`,
            `Пройдено тестов: ${stats.totalCount}, дней занятий: ${stats.activeDays}, средний балл ${stats.averageScore}/100.`,
          )}\n${done.join("\n")}`,
          links: [["/history", ["Xem lịch sử", "Открыть историю"]]],
        };
      },
      async nextStep() {
        const stats = await statsOf();
        const done = (stats?.levelStats || []).filter((row) => row.count);
        const goal = user
          ? (await profile?.getProfile(user.id).catch(() => null))?.targetLevel
          : null;
        if (!done.length) {
          const level = "A1";
          return {
            text: `${say(
              `Mình chưa có kết quả làm bài của bạn, nên bạn thử bắt đầu từ ${level}. Nếu làm được trên ${PASS_SCORE} điểm thì chuyển lên A2.`,
              `Пока у меня нет ваших результатов, поэтому начните с ${level}. Если наберёте больше ${PASS_SCORE}, переходите на A2.`,
            )}\n${levelText(level)}`,
            links: [
              ["/practice", ["Mở phần luyện tập", "Открыть тренировку"]],
              ...articlesFor(level),
            ],
          };
        }
        const highest = done.at(-1);
        const passed = highest.best >= PASS_SCORE;
        const level = passed
          ? LEVELS[
              Math.min(LEVELS.indexOf(highest.level) + 1, LEVELS.length - 1)
            ]
          : highest.level;
        const advice = passed
          ? say(
              `Điểm cao nhất của bạn ở ${highest.level} là ${highest.best}/100, đủ vững để học ${level}.`,
              `Ваш лучший балл на ${highest.level} — ${highest.best}/100, можно переходить к ${level}.`,
            )
          : say(
              `Điểm cao nhất của bạn ở ${highest.level} là ${highest.best}/100. Bạn nên luyện thêm ${level} đến khi đạt khoảng ${PASS_SCORE} rồi mới lên bậc.`,
              `Ваш лучший балл на ${highest.level} — ${highest.best}/100. Потренируйте ${level} ещё, пока не наберёте около ${PASS_SCORE}.`,
            );
        const target = goal
          ? say(`\nMục tiêu của bạn: ${goal}.`, `\nВаша цель: ${goal}.`)
          : "";
        const list = cefrDetails[level].grammar
          .map((row) => `• ${row[ru]}`)
          .join("\n");
        return {
          text: `${advice}${target}\n${say("Phần nên ôn:", "Что повторить:")}\n${list}`,
          links: [
            ["/practice", ["Mở phần luyện tập", "Открыть тренировку"]],
            ["/history", ["Xem lại câu sai", "Разобрать ошибки"]],
            ...articlesFor(level),
          ],
        };
      },
    };
    async function explain(topic) {
      const { tag, next } = topic;
      if (!topic.run)
        return reply(topic.answer[ru], { links: topic.links, next, tag });
      const result = await runs[topic.run](topic);
      return reply(result.text, { links: result.links, next, tag });
    }

    if (!wordsOf(text).length && !fold(text)) {
      const staff = user && !canUseStudyRoutes(user);
      return reply(
        say(
          "Привет! Mình là Masha, trợ lý của Russo. Bạn muốn hỏi gì về tiếng Nga hay cách dùng trang này?",
          "Привет! Я Маша, помощница Russo. Что вы хотите узнать о русском языке или о сайте?",
        ),
        {
          tag: "start",
          next: staff
            ? ["admin_users", "admin_posts", "help"]
            : user
              ? ["next_step", "cases", "modes"]
              : ["start", "cases", "blog"],
        },
      );
    }

    const [best, ...others] = topicsFor(text);
    const folded = fold(text);
    if (ASKS_FOR_PHRASE.test(folded) && !(best?.mark > 0.9)) {
      const phrase = folded.replace(PHRASE_FRAME, " ").trim();
      const [hit] = phrase ? phraseBag.search(phrase, 1) : [];
      if (hit?.score >= PHRASE_SCORE) {
        const { vi, ru: russian, sound, example } = hit.document.phrase;
        const meaning = vi[0].toUpperCase() + vi.slice(1);
        return reply(
          `${meaning}: ${russian}${sound && !ru ? `\nĐọc gần như: ${sound}` : ""}${example ? `\n${say("Ví dụ:", "Пример:")} ${example}` : ""}`,
          { tag: "phrase", next: ["phrases", "vocabulary", "stress"] },
        );
      }
    }

    const levels = new Set(text.match(LEVEL));
    if (levels.size > 1) return explain(topicOf.get("levels"));
    const known = !OTHER_LANGUAGE.test(folded);
    if (known && best?.mark >= SURE_MARK) return explain(best.topic);
    if (levels.size) return explain(topicOf.get(`level_${[...levels][0]}`));
    const [article] = articles.bag
      .search(text, 8)
      .filter((hit) => hit.coverage >= ARTICLE_COVERAGE);
    if (known && best?.mark >= TOPIC_MARK) {
      const guess = await explain(best.topic);
      const question = best.topic.title[ru];
      return {
        ...guess,
        text: `${say(`Mình hiểu là bạn hỏi “${question}”.`, `Кажется, вы спрашиваете: «${question}»`)}\n${guess.text}`,
      };
    }
    if (known && article?.score >= ARTICLE_SCORE) {
      const { post, section } = article.document;
      const part = section[ru];
      const examples = (part?.examples || [])
        .slice(0, 3)
        .map((row) => `• ${row.slice(0, 2).join(" – ")}`);
      const body = [
        part?.paragraphs?.[0] && shorten(part.paragraphs[0]),
        ...examples,
      ].filter(Boolean);
      return reply(
        `${say("Mình tìm thấy phần này trong blog:", "Вот что есть об этом в блоге:")}\n${body.join("\n")}`,
        {
          tag: "article",
          links: [post.slug],
          next: [...(best ? [best.topic.tag] : []), "blog", "help"],
        },
      );
    }

    // Close, but not close enough to answer: offer the nearest questions.
    const near = [best, ...others]
      .filter((hit) => hit?.mark > 0.3)
      .map((hit) => hit.topic.tag);
    if (translates && known && ASKS_FOR_PHRASE.test(folded))
      return reply(
        say(
          "Câu này chưa có trong sổ câu của mình. Bạn chuyển sang “Dịch” ở phía trên rồi gửi riêng câu cần dịch nhé.",
          "Этой фразы нет в моём разговорнике. Включите «Перевод» вверху и отправьте только саму фразу.",
        ),
        { tag: "unknown", next: ["translate", "phrases", ...near] },
      );
    return reply(
      say(
        "Câu này mình chưa có câu trả lời chắc chắn, nên không đoán bừa. Bạn thử hỏi ngắn hơn, chọn một gợi ý bên dưới, hoặc nhắn cho giáo viên nhé.",
        "Точного ответа у меня нет, а гадать не буду. Спросите короче, выберите подсказку ниже или напишите преподавателю.",
      ),
      {
        tag: "unknown",
        links: [["/messages", ["Nhắn giáo viên", "Написать"], "CHAT_USE"]],
        next: [...new Set([...near, "help", "cases", "start"])],
      },
    );
  }

  return { answer };
}

import { json } from "../http/respond.mjs";

function refuseTranslation(body, translator, mayTranslate) {
  if (!mayTranslate)
    return json({ error: "Hãy đăng nhập để dùng chế độ dịch." }, 403);
  if (!translator.enabled)
    return json({ error: "Chế độ dịch cần khóa OpenAI trên máy chủ." }, 503);
  const text = body.text;
  if (typeof text !== "string" || text.length > MAX_TRANSLATION)
    return json(
      { error: `Đoạn cần dịch tối đa ${MAX_TRANSLATION} ký tự.` },
      400,
    );
  if (!directionOf(text))
    return json({ error: "Hãy nhập câu tiếng Nga hoặc tiếng Việt." }, 400);
  return null;
}

const TRANSLATION_REFUSALS = {
  key: "Chưa dịch được: khóa OpenAI của máy chủ không hợp lệ hoặc đã hết hạn. Hãy báo quản trị viên.",
  quota:
    "Chưa dịch được: tài khoản OpenAI của máy chủ đã hết hạn mức. Hãy báo quản trị viên.",
};

async function translate(text, translator) {
  try {
    return json(await translator.translate(text));
  } catch (error) {
    if (error.name === "TimeoutError")
      return json({ error: "Dịch lâu quá. Hãy thử lại." }, 504);
    // `fetch` reports a broken connection as a TypeError, in English.
    if (error instanceof TypeError)
      return json({ error: "Không kết nối được dịch vụ dịch." }, 502);
    return json(
      { error: TRANSLATION_REFUSALS[error.reason] || error.message },
      502,
    );
  }
}

export async function handleAssistant(
  request,
  { assistant, translator, connection, user, mayTranslate, rateLimited, env },
) {
  if (request.method !== "POST")
    return json({ error: "Phương thức không hỗ trợ." }, 405);
  const body = await request.json().catch(() => null);
  const mode = body?.mode || "ask";
  if (mode === "analyze") {
    if (rateLimited(false))
      return json({ error: "Bạn hỏi nhanh quá. Hãy chờ một phút." }, 429);
    try {
      return json(await analyzeSentence(body?.text, env || process.env));
    } catch (error) {
      return json({ error: error.message }, 400);
    }
  }
  if (mode === "roleplay") {
    if (rateLimited(false))
      return json({ error: "Bạn hỏi nhanh quá. Hãy chờ một phút." }, 429);
    return json(
      await runRoleplay(
        {
          scenarioId: body?.scenario,
          text: body?.text,
          history: body?.history,
        },
        env || process.env,
      ),
    );
  }
  const translating = mode === "translate";
  if (translating) {
    const refusal = refuseTranslation(body, translator, mayTranslate);
    if (refusal) return refusal;
  }
  if (rateLimited(translating))
    return json({ error: "Bạn hỏi nhanh quá. Hãy chờ một phút." }, 429);
  if (translating) return translate(body.text.trim(), translator);
  const text = body?.text;
  if (typeof text !== "string" || text.length > MAX_TEXT)
    return json({ error: `Câu hỏi cần tối đa ${MAX_TEXT} ký tự.` }, 400);
  return json(
    await assistant.answer({
      text,
      lang: body.lang,
      user,
      blog: connection?.blog,
      store: user && connection?.forUser(user.id),
      profile: connection?.profile,
      translates: translator.enabled,
    }),
  );
}
