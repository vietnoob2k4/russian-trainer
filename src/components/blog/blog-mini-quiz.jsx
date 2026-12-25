"use client";

import { useMemo, useState } from "react";
import { SaveVocabButton } from "@/components/vocab/save-vocab-button";
import { speakRussian } from "@/lib/client/speech";
import { buildBlogQuiz } from "@/lib/shared/blog-quiz";
import { pick } from "@/lib/shared/i18n";
import { useTrainer } from "@/providers/trainer-provider";

export function BlogMiniQuiz({ post }) {
  const { lang } = useTrainer();
  const questions = useMemo(
    () => buildBlogQuiz(post, 4),
    [post?.slug, post?.level, post?.category],
  );
  const [answers, setAnswers] = useState({});

  if (!questions.length) return null;

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.filter(
    (q) => answers[q.id] === q.answer,
  ).length;
  const finished = answeredCount === questions.length;

  return (
    <section
      className="panel blog-mini-quiz"
      aria-label={pick(lang, "Mini-quiz nhanh cuối bài", "Мини-тест по статье")}
    >
      <div className="blog-card-meta">
        <span className="badge">
          {pick(lang, "Mini-Quiz · 4 câu", "Мини-тест · 4 вопр.")}
        </span>
        {finished && (
          <strong className="positive">
            {pick(
              lang,
              `Kết quả: ${correctCount}/${questions.length} câu đúng`,
              `Результат: ${correctCount}/${questions.length}`,
            )}
          </strong>
        )}
      </div>
      <h2>
        {pick(
          lang,
          "Ôn nhanh từ vựng theo trình độ bài viết",
          "Быстрая проверка слов по уровню статьи",
        )}
      </h2>
      <div className="blog-quiz-list">
        {questions.map((q, idx) => {
          const picked = answers[q.id];
          const isRight = picked === q.answer;
          return (
            <div className="blog-quiz-item" key={q.id}>
              <div className="blog-quiz-head">
                <div>
                  <span className="tiny">
                    {pick(lang, `Câu ${idx + 1}`, `Вопрос ${idx + 1}`)} ·{" "}
                    {q.level}
                  </span>
                  <div className="blog-quiz-word">
                    <strong lang="ru">{q.word}</strong>
                    {q.phonetic && (
                      <span className="blog-vocab-phonetic">{q.phonetic}</span>
                    )}
                    <button
                      type="button"
                      className="blog-speak-chip"
                      onClick={() =>
                        speakRussian(q.word.replace(/\u0301/g, ""))
                      }
                      aria-label={pick(lang, "Nghe phát âm", "Озвучить")}
                    >
                      🔊
                    </button>
                  </div>
                </div>
                <SaveVocabButton
                  word={q.word}
                  meaning={q.meaningVi}
                  phonetic={q.phonetic}
                  example={q.exampleRu || q.example}
                  level={q.level === "B1+" ? "B1" : q.level}
                  source="blog-quiz"
                  compact
                />
              </div>
              <div className="blog-quiz-options">
                {q.options.map((opt) => {
                  const chosen = picked === opt.word;
                  const rightOpt = opt.word === q.answer;
                  const cls = picked
                    ? rightOpt
                      ? " is-correct"
                      : chosen
                        ? " is-wrong"
                        : ""
                    : "";
                  return (
                    <button
                      key={opt.word}
                      type="button"
                      disabled={!!picked}
                      className={`secondary blog-quiz-opt${cls}`}
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [q.id]: opt.word }))
                      }
                    >
                      {pick(lang, opt.meaningVi, opt.meaningRu)}
                    </button>
                  );
                })}
              </div>
              {picked && (
                <p className={`tiny ${isRight ? "positive" : "negative"}`}>
                  {isRight
                    ? pick(lang, "✓ Chính xác!", "✓ Верно!")
                    : pick(
                        lang,
                        `Chưa đúng — nghĩa là: ${q.meaningVi}`,
                        `Неверно — правильный ответ: ${q.meaningRu}`,
                      )}
                  {q.example ? ` · ${q.example}` : ""}
                </p>
              )}
            </div>
          );
        })}
      </div>
      {answeredCount > 0 && (
        <div className="blog-quiz-foot">
          <button
            type="button"
            className="secondary"
            onClick={() => setAnswers({})}
          >
            {pick(lang, "Làm lại mini-quiz", "Пройти ещё раз")}
          </button>
        </div>
      )}
    </section>
  );
}
