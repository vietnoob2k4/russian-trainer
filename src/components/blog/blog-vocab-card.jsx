"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { speakRussian } from "@/lib/client/speech";
import { canUseStudyRoutes } from "@/lib/shared/permissions";
import { pick } from "@/lib/shared/i18n";

/** One word of the blog's "new words" tab, with its sound and an example. */
export function BlogVocabCard({ item }) {
  const { lang, user, connected, api, notify } = useTrainer();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const exText = lang === "ru" ? item.exampleRu : item.example;
  const canSave = !!user && connected && canUseStudyRoutes(user);

  async function saveWord() {
    if (!canSave || saving || saved) return;
    setSaving(true);
    try {
      const res = await api("/api/vocab", {
        action: "add",
        word: item.word,
        meaning: lang === "ru" ? item.meaningRu : item.meaningVi,
        phonetic: item.phonetic || "",
        example: exText || "",
        level: item.level || "A1",
        source: "blog",
        tag: lang === "ru" ? item.posRu || "" : item.posVi || "",
      });
      setSaved(true);
      notify?.(
        res.existed
          ? pick(lang, "Từ này đã có trong sổ từ vựng.", "Слово уже в словаре.")
          : pick(lang, "Đã lưu vào sổ từ vựng!", "Сохранено в словарь!"),
      );
    } catch (err) {
      notify?.(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="panel blog-vocab-card">
      <div className="blog-card-meta">
        <span className="badge">{item.level}</span>
        <span>{lang === "ru" ? item.posRu : item.posVi}</span>
        {canSave && (
          <button
            type="button"
            className={`blog-save-vocab-btn${saved ? " is-saved" : ""}`}
            disabled={saving || saved}
            onClick={saveWord}
            aria-label={pick(
              lang,
              `Lưu từ ${item.word} vào sổ từ`,
              `Сохранить ${item.word} в словарь`,
            )}
          >
            {saved
              ? pick(lang, "★ Đã lưu", "★ Сохранено")
              : pick(lang, "☆ Lưu từ", "☆ В словарь")}
          </button>
        )}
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
