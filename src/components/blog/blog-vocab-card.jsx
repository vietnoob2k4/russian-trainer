"use client";

import { useTrainer } from "@/providers/trainer-provider";
import { speakRussian } from "@/lib/client/speech";
import { pick } from "@/lib/shared/i18n";

/** One word of the blog's "new words" tab, with its sound and an example. */
export function BlogVocabCard({ item }) {
  const { lang } = useTrainer();
  const exText = lang === "ru" ? item.exampleRu : item.example;
  return (
    <article className="panel blog-vocab-card">
      <div className="blog-card-meta">
        <span className="badge">{item.level}</span>
        <span>{lang === "ru" ? item.posRu : item.posVi}</span>
      </div>
      <div className="blog-vocab-head">
        <div>
          <h3 lang="ru">{item.word}</h3>
          <span className="blog-vocab-phonetic">{item.phonetic}</span>
        </div>
        <button
          type="button"
          className="blog-speak-chip"
          onClick={() => speakRussian(item.word.replace(/\u0301/g, ""))}
          aria-label={pick(
            lang,
            `Nghe từ ${item.word}`,
            `Послушать ${item.word}`,
          )}
        >
          🔊 {pick(lang, "Nghe", "Звук")}
        </button>
      </div>
      <p className="blog-vocab-meaning">
        {lang === "ru" ? item.meaningRu : item.meaningVi}
      </p>
      <button
        type="button"
        className="blog-vocab-example"
        onClick={() =>
          speakRussian(
            exText
              .split("—")[0]
              .replace(/\u0301/g, "")
              .trim(),
          )
        }
        title={pick(
          lang,
          "Bấm để nghe câu ví dụ",
          "Нажмите, чтобы послушать пример",
        )}
      >
        <span lang="ru">{exText}</span>
      </button>
    </article>
  );
}
