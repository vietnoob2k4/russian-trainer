"use client";

import { useTrainer } from "@/providers/trainer-provider";

export function LanguageSwitch({ compact = false }) {
  const { lang, setLang } = useTrainer();
  const isRu = lang === "ru";

  return (
    <div
      className={`lang-switch${compact ? " lang-switch-compact" : ""}`}
      role="group"
      aria-label={
        isRu
          ? "Язык интерфейса: Русский или Вьетнамский + Русский"
          : "Ngôn ngữ hệ thống: Việt + Nga hoặc Hoàn toàn tiếng Nga"
      }
      title={
        isRu
          ? "Режим языка системы: Русский / Вьетнамский + Русский"
          : "Chế độ ngôn ngữ toàn hệ thống: Việt + Nga / Chỉ tiếng Nga"
      }
    >
      <button
        type="button"
        className={!isRu ? "active" : ""}
        aria-pressed={!isRu}
        onClick={() => setLang("vi-ru")}
      >
        {compact ? "VN+RU" : "Việt + Nga"}
      </button>
      <button
        type="button"
        className={isRu ? "active" : ""}
        aria-pressed={isRu}
        onClick={() => setLang("ru")}
      >
        {compact ? "RU" : "Русский"}
      </button>
    </div>
  );
}
