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
      {settings.sessionMode === "exam" && (
        <div className="exam-limit-row">
          <label className="field-label" htmlFor="time-limit">
            {pick(lang, "Giới hạn thời gian", "Ограничение времени")}
          </label>
          <div className="select-wrap">
            <select
              id="time-limit"
              disabled={busy}
              value={settings.timeLimitMinutes || 0}
              onChange={(e) =>
                updateSettings({ timeLimitMinutes: Number(e.target.value) })
              }
            >
              {[
                [0, pick(lang, "Không giới hạn", "Без ограничения")],
                [10, pick(lang, "10 phút", "10 минут")],
                [20, pick(lang, "20 phút", "20 минут")],
                [30, pick(lang, "30 phút", "30 минут")],
                [45, pick(lang, "45 phút", "45 минут")],
                [60, pick(lang, "60 phút", "60 минут")],
              ].map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </>
  );
}
