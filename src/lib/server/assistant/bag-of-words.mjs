// Words that say nothing about the topic. The first group is matched with its
// accents, because without them it would hide other words ("thì" and "thi").
const ACCENTED_STOP_WORDS = new Set(
  "thì là mà của và với ở có cô các những một cái này đó kia ấy sẽ đã đang rất quá lắm vậy thế nhé nhỉ nha ạ à ơi ừ để cho hỏi được muốn cần nên tớ mình tôi em anh chị bạn cậu".split(
    " ",
  ),
);
const STOP_WORDS = new Set(
  "la ma cua cho hoi minh toi em anh ban duoc voi nhe nha oi ah a ak va nhung mot cac tieng nga russo web trang я мне меня мой это ли же по русский русском русского язык языка языке пожалуйста the is a to".split(
    " ",
  ),
);
// Question words and Russian prepositions: they help a little ("в hay на"),
// but the other words of a question say more about its topic.
const LIGHT_WORDS = new Set(
  "ai gi nao the sao hom giai thich khi lam phai co khong may bao nhieu dung nguoi khac nhau hay gio cau bi noi moi nay nay o dau cach thi nen xem biet muon kieu cho qua tai vi hon nua в и на не у ты вы вас вам а о об с к как что где когда какой какая какие сколько почему чем для мы он".split(
    " ",
  ),
);
const LIGHT = 0.45;
// What people type for the words the knowledge base uses.
const ALIASES = {
  ko: "khong",
  k: "khong",
  coi: "xem",
  hok: "khong",
  kg: "khong",
  dc: "duoc",
  ntn: "nhu the nao",
  bt: "bai tap",
  pass: "mat khau",
  password: "mat khau",
  tk: "tai khoan",
  acc: "tai khoan",
  account: "tai khoan",
  gv: "giao vien",
  admin: "quan tri",
  chat: "nhan tin",
  theme: "giao dien",
  level: "trinh do",
  test: "de thi",
  exam: "de thi",
  nsv: "нсв",
  sv: "св",
  torfl: "трки",
  trki: "трки",
};
const RUSSIAN_ENDING =
  /(иями|ями|ами|ого|его|ому|ему|ыми|ими|ешь|ишь|ете|ите|ать|ять|еть|ить|ся|сь|ов|ев|ей|ой|ый|ий|ая|яя|ое|ее|ые|ие|ую|юю|ом|ем|ым|им|ам|ям|ах|ях|ет|ит|ут|ют|ат|ят|ия|ию|ии|а|я|ы|и|о|е|у|ю|ь)$/u;

/** Lower case without accents, stress marks or punctuation. */
export const fold = (text) =>
  String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    // й is a letter of its own, not и with an accent.
    .replace(/(?<!и)\u0306|[\u0300-\u0305\u0307-\u036f]/g, "")
    .normalize("NFC")
    .replace(/đ/g, "d")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** The words of `text` in order, without stop words and Russian endings. */
export function wordsOf(text) {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFC")
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((word) => word && !ACCENTED_STOP_WORDS.has(word))
    .map(fold)
    .flatMap((word) => (ALIASES[word] || word).split(" "))
    .filter((word) => word && !STOP_WORDS.has(word))
    .map((word) =>
      /^\p{Script=Cyrillic}{5,}$/u.test(word)
        ? word.replace(RUSSIAN_ENDING, "")
        : word,
    );
}

const isLight = (feature) =>
  feature.split(" ").every((word) => LIGHT_WORDS.has(word));

/** Single words and neighbouring pairs, which keep "cách 4" apart from "4". */
function featuresOf(text) {
  const words = wordsOf(text);
  return [...words, ...words.slice(1).map((word, i) => `${words[i]} ${word}`)];
}

/** Whether one typing slip turns `a` into `b`. */
function almostEqual(a, b) {
  if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (s, from) => s.slice(from);
  return (
    rest(a, i + 1) === rest(b, i + 1) ||
    rest(a, i + 1) === rest(b, i) ||
    rest(a, i) === rest(b, i + 1) ||
    (a[i] === b[i + 1] &&
      a[i + 1] === b[i] &&
      rest(a, i + 2) === rest(b, i + 2))
  );
}

/**
 * Bag-of-words search. Every document becomes a vector of TF-IDF weights over
 * the words it contains, whatever their order, and a question is compared with
 * all of them by cosine similarity.
 *
 * `documents` are `{ text, ... }`, or `{ parts: [[text, weight]], ... }` when
 * some of the text, such as a title, matters more. Documents about the same
 * thing share a `group`; `coverage` counts the words of the whole group.
 */
export function createBagOfWords(documents) {
  const bags = documents.map(({ text, parts = [[text, 1]] }) => {
    const bag = new Map();
    for (const [part, weight] of parts)
      for (const feature of featuresOf(part))
        bag.set(feature, (bag.get(feature) || 0) + weight);
    return bag;
  });
  const frequency = new Map();
  for (const bag of bags)
    for (const feature of bag.keys())
      frequency.set(feature, (frequency.get(feature) || 0) + 1);
  const idf = (feature) =>
    Math.log(1 + bags.length / (1 + (frequency.get(feature) || 0))) *
    (isLight(feature) ? LIGHT : 1);
  const groups = new Map();
  const groupOf = (i) => documents[i].group ?? i;
  bags.forEach((bag, i) => {
    const words = groups.get(groupOf(i)) || new Set();
    for (const feature of bag.keys()) words.add(feature);
    groups.set(groupOf(i), words);
  });
  const vectors = bags.map((bag) => {
    const vector = new Map();
    let square = 0;
    for (const [feature, count] of bag) {
      const weight = (1 + Math.log(Math.max(count, 1))) * idf(feature);
      vector.set(feature, weight);
      square += weight * weight;
    }
    return { vector, length: Math.sqrt(square) || 1 };
  });
  const vocabulary = [...frequency.keys()].filter((f) => !f.includes(" "));

  function correct(word) {
    // Vietnamese syllables are too short: a slip often makes another word.
    if (frequency.has(word) || !/^\p{Script=Cyrillic}{5,}$/u.test(word))
      return word;
    return vocabulary.find((known) => almostEqual(word, known)) || word;
  }

  return {
    /** The best documents with their similarity and matched share, 0 to 1. */
    search(text, limit = 3) {
      const words = wordsOf(text).map(correct);
      const query = new Map();
      let square = 0;
      let total = 0;
      const add = (feature, factor) => {
        if (query.has(feature)) return;
        const weight = idf(feature) * factor;
        query.set(feature, weight);
        square += weight * weight;
      };
      for (const word of words) {
        // Unknown words lower the similarity: the question may be about
        // something else altogether.
        if (!query.has(word)) total += idf(word);
        add(word, 1);
      }
      for (let i = 1; i < words.length; i++) {
        const pair = `${words[i - 1]} ${words[i]}`;
        if (frequency.has(pair)) add(pair, 1);
      }
      const length = Math.sqrt(square) || 1;
      return vectors
        .map((document, i) => {
          const group = groups.get(groupOf(i));
          let dot = 0;
          let matched = 0;
          for (const [feature, weight] of query) {
            dot += weight * (document.vector.get(feature) || 0);
            if (!feature.includes(" ") && group.has(feature)) matched += weight;
          }
          return {
            document: documents[i],
            score: dot / (length * document.length),
            coverage: total ? matched / total : 0,
          };
        })
        .filter((hit) => hit.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    },
  };
}
