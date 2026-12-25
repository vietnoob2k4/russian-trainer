"use client";

import { useState } from "react";
import { speakRussian } from "@/lib/client/speech";
import {
  ASPECT_DRILLS,
  CASE_DRILLS,
  STRESS_DRILLS,
} from "@/lib/shared/russian-drills";
import { pick } from "@/lib/shared/i18n";

export function RussianDrillsPanel({ lang, onSaveWord }) {
  const [mode, setMode] = useState("stress"); // stress | cases | aspects
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState({ right: 0, total: 0 });
  const [savingWord, setSavingWord] = useState(false);

  const list =
    mode === "stress"
      ? STRESS_DRILLS
      : mode === "cases"
        ? CASE_DRILLS
        : ASPECT_DRILLS;
  const current = list[idx % list.length];
  const isCorrect =
    picked !== null &&
    (mode === "stress"
      ? picked === current.answerIndex
      : picked === current.answer);

  function switchMode(next) {
    setMode(next);
    setIdx(0);
    setPicked(null);
  }

  function answer(value) {
    if (picked !== null) return;
    setPicked(value);
    const ok =
      mode === "stress"
        ? value === current.answerIndex
        : value === current.answer;
    setScore((s) => ({
      right: s.right + (ok ? 1 : 0),
      total: s.total + 1,
    }));
    if (mode === "stress") {
      speakRussian(current.plain);
    }
  }

  function nextQuestion() {
    setIdx((cur) => (cur + 1) % list.length);
    setPicked(null);
  }

  async function saveCurrentStress() {
    if (!onSaveWord || mode !== "stress" || savingWord) return;
    setSavingWord(true);
    try {
      await onSaveWord({
        word: current.stressed,
        meaning: lang === "ru" ? current.meaningRu : current.meaningVi,
        level: "A2",
        note: lang === "ru" ? current.noteRu : current.noteVi,
        source: "drill",
        tag: "ударение",
      });
    } finally {
      setSavingWord(false);
    }
  }

  return (
    <section className="panel vocab-drill-card">
      <div className="vocab-drill-top">
        <div className="mistakes-skill-chips" role="tablist">
          {[
            ["stress", "Trọng âm (ударение)", "Ударение"],
            ["cases", "6 cách (падежи)", "Падежи"],
            ["aspects", "Thể động từ (НСВ/СВ)", "Вид глагола"],
          ].map(([id, vi, ru]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              className={`mistakes-chip${mode === id ? " active" : ""}`}
              onClick={() => switchMode(id)}
            >
              {pick(lang, vi, ru)}
            </button>
          ))}
        </div>
        <span className="admin-chip">
          {pick(
            lang,
            `Đúng ${score.right}/${score.total}`,
            `Верно ${score.right}/${score.total}`,
          )}
        </span>
      </div>

      <div className="vocab-drill-body">
        <div className="review-head">
          <span>
            {mode === "stress"
              ? pick(
                  lang,
                  "Bấm vào âm tiết nhận trọng âm",
                  "Выберите ударный слог",
                )
              : mode === "cases"
                ? current.caseName
                : current.pair}
          </span>
          <span className="tiny">
            {(idx % list.length) + 1} / {list.length}
          </span>
        </div>

        {mode === "stress" ? (
          <>
            <div className="stress-syllables" role="group">
              {current.syllables.map((syl, i) => {
                const chosen = picked === i;
                const isAnswer = i === current.answerIndex;
                const cls =
                  picked === null
                    ? ""
                    : isAnswer
                      ? "is-correct"
                      : chosen
                        ? "is-wrong"
                        : "";
                return (
                  <button
                    key={i}
                    type="button"
                    className={`stress-syl-btn ${cls}`}
                    onClick={() => answer(i)}
                    lang="ru"
                  >
                    {syl}
                  </button>
                );
              })}
            </div>
            <p className="vocab-drill-meaning">
              {pick(lang, "Nghĩa:", "Значение:")}{" "}
              <strong>
                {lang === "ru" ? current.meaningRu : current.meaningVi}
              </strong>
            </p>
          </>
        ) : (
          <>
            <h3 className="vocab-drill-prompt" lang="ru">
              {current.prompt}
            </h3>
            <div className="vocab-drill-options">
              {current.options.map((opt) => {
                const chosen = picked === opt;
                const isAnswer = opt === current.answer;
                const cls =
                  picked === null
                    ? ""
                    : isAnswer
                      ? "is-correct"
                      : chosen
                        ? "is-wrong"
                        : "";
                return (
                  <button
                    key={opt}
                    type="button"
                    className={`vocab-drill-opt ${cls}`}
                    onClick={() => answer(opt)}
                    lang="ru"
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {picked !== null && (
          <div
            className={`instant-feedback ${isCorrect ? "good" : "bad"}`}
            role="status"
          >
            <strong>
              {isCorrect
                ? pick(lang, "✓ Chính xác!", "✓ Верно!")
                : pick(lang, "Chưa đúng", "Неверно")}
            </strong>{" "}
            {mode === "stress" ? (
              <span lang="ru" className="stress-answer-word">
                {current.stressed}
              </span>
            ) : (
              <span lang="ru">
                <b>{current.answer}</b>
              </span>
            )}
            <p>
              {mode === "stress"
                ? lang === "ru"
                  ? current.noteRu
                  : current.noteVi
                : lang === "ru"
                  ? current.explanationRu
                  : current.explanationVi}
            </p>
          </div>
        )}

        <div className="vocab-drill-actions">
          <button
            type="button"
            className="secondary"
            onClick={() =>
              speakRussian(
                mode === "stress"
                  ? current.plain
                  : current.prompt.replace("___", current.answer),
              )
            }
          >
            🔊 {pick(lang, "Nghe phát âm", "Послушать")}
          </button>
          {mode === "stress" && onSaveWord && (
            <button
              type="button"
              className="secondary"
              disabled={savingWord}
              onClick={saveCurrentStress}
            >
              ☆ {pick(lang, "Lưu vào sổ từ", "В словарь")}
            </button>
          )}
          <button type="button" className="primary" onClick={nextQuestion}>
            {pick(lang, "Câu tiếp theo →", "Дальше →")}
          </button>
        </div>
      </div>
    </section>
  );
}
