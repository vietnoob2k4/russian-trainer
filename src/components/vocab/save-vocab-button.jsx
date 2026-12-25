"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";

/**
 * Reusable one-click "Save to personal SM-2 vocab notebook" button.
 * Works across Exam results, Masha translator, Blog mini-quiz, and Social posts.
 */
export function SaveVocabButton({
  word,
  meaning,
  example = "",
  phonetic = "",
  level = "A1",
  source = "app",
  className = "secondary",
  compact = false,
}) {
  const { api, connected, user, lang, notify } = useTrainer();
  const [state, setState] = useState("idle"); // idle | busy | saved

  const cleanWord = String(word || "")
    .trim()
    .slice(0, 120);
  if (!user || !connected || !cleanWord) return null;

  async function save(e) {
    e?.stopPropagation?.();
    if (state === "busy") return;
    let finalMeaning = String(meaning || "")
      .trim()
      .slice(0, 240);
    if (!finalMeaning) {
      const entered = window.prompt(
        pick(
          lang,
          `Nhập nghĩa cho "${cleanWord}":`,
          `Введите перевод для «${cleanWord}»:`,
        ),
      );
      if (!entered || !entered.trim()) return;
      finalMeaning = entered.trim().slice(0, 240);
    }
    setState("busy");
    try {
      const res = await api("/api/vocab", {
        action: "add",
        word: cleanWord,
        meaning: finalMeaning,
        example: String(example || "")
          .trim()
          .slice(0, 320),
        phonetic: String(phonetic || "")
          .trim()
          .slice(0, 120),
        level,
        source,
      });
      setState("saved");
      notify?.(
        res?.existed
          ? pick(lang, "Từ này đã có sẵn trong sổ từ.", "Слово уже в словаре.")
          : pick(lang, "Đã lưu vào sổ từ vựng!", "Сохранено в словарь!"),
      );
    } catch (err) {
      setState("idle");
      notify?.(err.message);
    }
  }

  return (
    <button
      type="button"
      className={`${className} save-vocab-btn${compact ? " is-compact" : ""}`}
      disabled={state === "busy"}
      aria-label={pick(lang, "Lưu vào sổ từ vựng", "Сохранить в словарь")}
      title={pick(lang, "Lưu vào sổ từ vựng SM-2", "Сохранить в словарь SM-2")}
      onClick={save}
    >
      {state === "saved"
        ? pick(lang, "★ Đã lưu", "★ В словаре")
        : pick(lang, "☆ Lưu từ", "☆ В словарь")}
    </button>
  );
}
