"use client";

import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";

export function SessionModeControls() {
  const { settings, updateSettings, busy, lang } = useTrainer();
  return (
    <>
      <span className="field-label">
        {pick(lang, "Chế độ làm bài", "Режим занятия")}
      </span>
      <div
        className="mode-choices"
        role="group"
        aria-label={pick(lang, "Chế độ làm bài", "Режим занятия")}
      >
        {[
          [
            "practice",
            pick(lang, "Luyện tập", "Тренировка"),
            pick(lang, "Hiện kết quả ngay từng câu", "Проверка каждого ответа"),
          ],
          [
            "exam",
            pick(lang, "Thi", "Экзамен"),
            pick(
              lang,
              "Làm đủ câu rồi nộp để chấm",
              "Оценка после сдачи всех заданий",
            ),
          ],
        ].map(([value, label, description]) => (
          <button
            key={value}
            className={`mode ${settings.sessionMode === value ? "selected" : ""}`}
            aria-pressed={settings.sessionMode === value}
            disabled={busy}
            onClick={() => updateSettings({ sessionMode: value })}
          >
            {label}
            <small>{description}</small>
          </button>
        ))}
      </div>
    </>
  );
}
