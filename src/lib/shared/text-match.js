/** Case endings and verb endings, longest first. */
export const RUSSIAN_ENDING =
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

/** Whether every word of `query` is somewhere in the texts, accents aside. */
export function foundIn(texts, query) {
  const text = fold(texts.filter(Boolean).join(" "));
  return fold(query)
    .split(" ")
    .every((word) => text.includes(word));
}

// Letters that only differ in what `fold` leaves out: е and ё, or a, á and ạ.
const variants = new Map();
for (const [first, last] of [
  [0xc0, 0x24f],
  [0x400, 0x45f],
  [0x1ea0, 0x1eff],
])
  for (let code = first; code <= last; code++) {
    const letter = String.fromCharCode(code);
    const plain = fold(letter);
    if (plain && plain !== letter.toLowerCase())
      variants.set(plain, (variants.get(plain) || "") + letter);
  }

/**
 * A regular expression, as text, that finds `text` with or without accents
 * and stress marks. An accent that was typed has to be there, except the dots
 * of ё, which are often left out.
 */
export const accentPattern = (text) =>
  [
    ...String(text ?? "")
      .normalize("NFC")
      .replace(/^[\u0300-\u036f]+/g, "")
      .replace(/([\u0300-\u036f]{2})[\u0300-\u036f]+/g, "$1")
      .toLowerCase()
      .replaceAll("ё", "е"),
  ]
    .map((letter) => {
      if (/^[\u0300-\u036f]$/.test(letter)) return letter;
      const others = variants.get(letter);
      const own = letter.replace(/[.*+?^${}()|[\]\\]/, "\\$&");
      return `${others ? `[${letter}${others}]` : own}[\u0300-\u036f]{0,3}`;
    })
    .join("");

export const escapeRegex = (text) =>
  String(text ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whether one typing slip turns `a` into `b`. */
export function almostEqual(a, b) {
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
