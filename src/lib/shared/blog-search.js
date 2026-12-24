import { RUSSIAN_ENDING, almostEqual, fold } from "./text-match.js";

const WORD = /[\p{L}\p{M}\p{N}]+/gu;
const CYRILLIC = /^\p{Script=Cyrillic}+$/u;
const NUMBER = /^\d+$/;

// Left out of a search that has other words. Accented words are listed with
// their accents too: "thì" is filler, but "thi" is an exam.
const FILLER = new Set(
  "là và của cho để với thì mà các những một về được bị hay hoặc như thế nào làm sao gì có la va cua voi cac nhung mot ve duoc bi hoac nhu nao lam gi co и или это что как для".split(
    " ",
  ),
);
// Too short for the transliteration below to match on its own.
const ALIASES = { sv: "св" };

const LATIN = Object.fromEntries(
  "а:a б:b в:v г:g д:d е:e ж:zh з:z и:i й:y к:k л:l м:m н:n о:o п:p р:r с:s т:t у:u ф:f х:kh ц:ts ч:ch ш:sh щ:shch ъ: ы:y ь: э:e ю:yu я:ya"
    .split(" ")
    .map((pair) => pair.split(":")),
);

/** Lower case, one Unicode form, without Russian stress marks. */
const plain = (word) =>
  word
    .toLowerCase()
    .normalize("NFC")
    .replace(/\u0301/g, "");

const tokens = (text) => (String(text ?? "").match(WORD) || []).map(plain);

const stemOf = (word) =>
  word.length >= 5 && CYRILLIC.test(word)
    ? word.replace(RUSSIAN_ENDING, "")
    : word;

function describe(raw) {
  const folded = fold(raw);
  return {
    raw,
    folded,
    stem: stemOf(folded),
    latin: CYRILLIC.test(folded)
      ? [...folded].map((letter) => LATIN[letter] ?? letter).join("")
      : "",
  };
}

const sectionTexts = (sections) =>
  (sections || []).flatMap((section) => [
    section.heading,
    ...(section.paragraphs || []),
    ...(section.examples || []).map((row) => row.join(" — ")),
  ]);

/** What can be searched in an article, in both languages, with its weight. */
function fieldsOf(post) {
  const sections = [post.sections, post.sectionsVi, post.sectionsRu].flatMap(
    (list) => list || [],
  );
  return [
    [10, [post.title, post.titleVi, post.titleRu]],
    [5, sections.map((section) => section.heading)],
    [4, [post.categoryLabel, post.categoryLabelRu, post.level]],
    [4, [post.excerpt, post.excerptVi, post.excerptRu]],
    [3, [post.previewRu]],
    [2, [post.slug]],
    [1, sectionTexts(sections)],
  ].map(([weight, texts]) => ({
    weight,
    texts: [...new Set(texts.filter(Boolean))].map(tokens),
  }));
}

/** The known words that `term` stands for, with how well each one fits. */
function resolve(term, vocabulary, isLast) {
  const { raw, folded, stem } = term;
  const found = new Map();
  // Only the word being typed, or a long one, may be the start of a word.
  const mayStart = !NUMBER.test(folded) && (isLast || folded.length >= 4);
  const collect = (rate) => {
    for (const word of vocabulary) {
      const quality = rate(word);
      if (quality) found.set(word.raw, quality);
    }
    return found.size > 0;
  };
  // Typed accents count, unless nothing is written that way.
  if (
    raw !== folded &&
    collect((word) =>
      word.raw === raw ? 1 : mayStart && word.raw.startsWith(raw) ? 0.6 : 0,
    )
  )
    return found;
  if (
    collect((word) => {
      if (word.raw === raw) return 1;
      if (word.folded === folded) return 0.9;
      if (stem !== folded && word.stem === stem) return 0.8;
      if (word.stem !== word.folded && word.stem === folded) return 0.8;
      if (mayStart && word.folded.startsWith(folded)) return 0.6;
      if (folded.length >= 3 && word.latin === folded) return 0.6;
      if (folded.length >= 4 && word.latin.startsWith(folded)) return 0.4;
      return 0;
    })
  )
    return found;
  if (folded.length >= 4 && !NUMBER.test(folded))
    collect((word) =>
      almostEqual(folded, word.folded) || almostEqual(folded, word.latin)
        ? 0.3
        : 0,
    );
  return found;
}

/** Where `terms` stand in `words`: for each term, its best quality or 0. */
function qualitiesIn(words, terms) {
  return terms.map((term) =>
    words.reduce(
      (best, word, i) =>
        term.after && !term.after.words.has(words[i - 1])
          ? best
          : Math.max(best, term.words.get(word) || 0),
      0,
    ),
  );
}

/** How many neighbouring terms also stand next to each other in `words`. */
const pairsIn = (words, terms) =>
  terms.filter(
    (term, i) =>
      i > 0 &&
      terms[i - 1].position === term.position - 1 &&
      words.some(
        (word, at) =>
          at > 0 &&
          term.words.has(word) &&
          terms[i - 1].words.has(words[at - 1]),
      ),
  ).length;

/**
 * Searches articles by title, headings, summary and full text. Accents, stress
 * marks and Russian endings may be left out, Russian words may be typed in
 * Latin letters, and a word that is not known may hold one typing slip.
 */
export function createBlogSearch(posts) {
  const entries = posts.map((post) => ({ post, fields: fieldsOf(post) }));
  const frequency = new Map();
  for (const { fields } of entries) {
    const words = new Set(fields.flatMap((field) => field.texts.flat()));
    for (const word of words)
      frequency.set(word, (frequency.get(word) || 0) + 1);
  }
  const vocabulary = [...frequency.keys()].map(describe);

  function parse(query) {
    const all = tokens(query)
      .map((raw) => ALIASES[raw] || raw)
      .map((raw, position) => ({ ...describe(raw), position }));
    const useful = all.filter((term) => !FILLER.has(term.raw));
    const terms = useful.length ? useful : all;
    terms.forEach((term, i) => {
      term.words = resolve(term, vocabulary, term === all.at(-1));
      const previous = terms[i - 1];
      // "cách 2" is one name: a 2 elsewhere in the article does not count.
      if (
        NUMBER.test(term.raw) &&
        previous?.position === term.position - 1 &&
        previous.words.size
      )
        term.after = previous;
    });
    return terms;
  }

  /**
   * The articles for `query`, best first. `exact` is false when no article has
   * every word and these are only the closest ones.
   */
  return function search(query) {
    const terms = parse(query);
    if (!terms.length) return { posts, terms, exact: true };
    const scored = entries.map(({ post, fields }) => {
      const best = terms.map(() => 0);
      let pairs = 0;
      for (const { weight, texts } of fields) {
        let fieldPairs = 0;
        for (const words of texts) {
          qualitiesIn(words, terms).forEach((quality, i) => {
            best[i] = Math.max(best[i], quality * weight);
          });
          fieldPairs = Math.max(fieldPairs, pairsIn(words, terms));
        }
        pairs += fieldPairs * weight;
      }
      return { post, best, pairs };
    });
    // Words that few articles have say the most about what is wanted.
    const rarity = terms.map((_, i) => {
      const count = scored.filter(({ best }) => best[i]).length;
      return Math.log(1 + posts.length / (1 + count));
    });
    const known = terms.map((_, i) => scored.some(({ best }) => best[i]));
    const sum = (list) => list.reduce((total, value) => total + value, 0);
    const knownTotal = sum(rarity.filter((_, i) => known[i]));
    const ranked = scored
      .map(({ post, best, pairs }) => ({
        post,
        complete: best.every(Boolean),
        coverage: sum(rarity.filter((_, i) => best[i])) / (knownTotal || 1),
        score: sum(best.map((value, i) => value * rarity[i])) + pairs,
      }))
      .filter(({ coverage }) => coverage > 0)
      .sort((a, b) => b.score - a.score);
    const complete = ranked.filter((item) => item.complete);
    const hits = complete.length
      ? complete
      : ranked.filter((item) => item.coverage >= 0.6);
    return {
      posts: hits.map((item) => item.post),
      terms: terms.filter((term) => term.words.size),
      exact: complete.length > 0,
    };
  };
}

/** `text` in pieces, `hit` marking the words that `terms` found. */
export function highlightParts(text, terms) {
  const source = String(text ?? "");
  const parts = [];
  let end = 0;
  let previous = "";
  for (const match of source.matchAll(WORD)) {
    const word = plain(match[0]);
    const hit = terms.some(
      (term) =>
        term.words.has(word) && (!term.after || term.after.words.has(previous)),
    );
    previous = word;
    if (!hit) continue;
    if (match.index > end)
      parts.push({ text: source.slice(end, match.index), hit: false });
    parts.push({ text: match[0], hit: true });
    end = match.index + match[0].length;
  }
  if (end < source.length) parts.push({ text: source.slice(end), hit: false });
  return parts;
}

/**
 * The passage of the article that explains the match, or "" when the texts in
 * `shown` already hold as many of the words.
 */
export function matchingPassage(post, terms, shown, length = 150) {
  const countIn = (texts) =>
    terms.filter((_, i) =>
      texts.some((text) => qualitiesIn(tokens(text), terms)[i]),
    ).length;
  const already = countIn(shown);
  if (already === terms.length) return "";
  let best = "";
  // The language on screen comes first; the other one only if it must.
  for (const sections of [post.sections, post.sectionsVi, post.sectionsRu]) {
    let bestCount = 0;
    for (const text of sectionTexts(sections)) {
      const count = countIn([text]);
      if (count > bestCount && countIn([...shown, text]) > already) {
        best = text;
        bestCount = count;
      }
    }
    if (best) break;
  }
  if (!best) return "";
  if (best.length <= length) return best;
  const parts = highlightParts(best, terms);
  const firstHit = parts[0].hit ? 0 : parts[0].text.length;
  let start = Math.max(0, Math.min(firstHit - 40, best.length - length));
  if (start) start = best.indexOf(" ", start) + 1;
  let end = Math.min(best.length, start + length);
  if (end < best.length) end = Math.max(best.lastIndexOf(" ", end), firstHit);
  return `${start ? "… " : ""}${best.slice(start, end)}${end < best.length ? " …" : ""}`;
}
