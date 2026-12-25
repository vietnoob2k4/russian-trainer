"use client";

import { useState } from "react";
import { isOpen } from "@/lib/shared/exercise-types";
import { exerciseTypeLabel, pick, skillLabel } from "@/lib/shared/i18n";
import { QuestionMedia } from "./question-media";
import { SaveVocabButton } from "@/components/vocab/save-vocab-button";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { formatDate } from "@/lib/client/constants";

export function ResultScreen({ record }) {
  const trainer = useTrainer();
  const { lang } = trainer;
  const chat = useChat();
  const [wrongOnly, setWrongOnly] = useState(false);
  const { exam, answers, result } = record || trainer;
  if (!exam || !result)
    return (
      <section className="panel empty">
        <h2>{pick(lang, "Chưa có kết quả bài làm", "Результатов пока нет")}</h2>
        <button
          className="primary"
          onClick={() => trainer.navigate("/history")}
        >
          {pick(lang, "Xem lịch sử làm bài", "Открыть историю")}
        </button>
      </section>
    );
  const correct = result.items.filter((x) => x.score === 100).length;
  const saved = !!record || result.historySaved;
  // Questions can be sent to a teacher once the attempt is stored.
  const attemptId = record?.id || (result.historySaved && exam.attemptId);
  return (
    <>
      <div className="eyebrow">
        {pick(lang, "BẠN ĐÃ HOÀN THÀNH BUỔI LUYỆN", "ТРЕНИРОВКА ЗАВЕРШЕНА")}
      </div>
      <h1>
        {pick(
          lang,
          <>
            Mỗi lần thử, <em>một bước tiến.</em>
          </>,
          <>
            Каждая попытка — <em>шаг вперёд.</em>
          </>,
        )}
      </h1>
      <p className="lead">
        {exam.title} ·{" "}
        {exam.sessionMode === "exam"
          ? pick(lang, "Thi", "Экзамен")
          : pick(lang, "Luyện tập", "Тренировка")}{" "}
        · {result.gradedBy}
      </p>
      {record && (
        <p className="tiny">
          {pick(lang, "Hoàn thành:", "Завершено:")}{" "}
          {formatDate(record.date, lang)} ·{" "}
          {pick(
            lang,
            `${Math.floor(record.seconds / 60)} phút ${record.seconds % 60} giây`,
            `${Math.floor(record.seconds / 60)} мин ${record.seconds % 60} с`,
          )}
        </p>
      )}
      <div className="result-hero">
        <div className="score-ring">
          <b>{result.score ?? "—"}</b>
          <small>{pick(lang, "trên 100 điểm", "из 100 баллов")}</small>
        </div>
        <div>
          <h2>
            {result.score === null
              ? pick(
                  lang,
                  "Đối chiếu phần tự luận theo rubric",
                  "Сверьте открытые ответы с критериями",
                )
              : result.score >= 80
                ? pick(lang, "Bạn làm tốt lắm!", "Отличный результат!")
                : result.score >= 50
                  ? pick(lang, "Bạn đang tiến bộ.", "Хороший прогресс.")
                  : pick(
                      lang,
                      "Cùng ôn lại từng bước nhé.",
                      "Разберём ошибки шаг за шагом.",
                    )}
          </h2>
          <p>
            {pick(
              lang,
              `${correct}/${exam.questions.length} câu đạt điểm tối đa.`,
              `${correct} из ${exam.questions.length} заданий на максимальный балл.`,
            )}
            <br />
            {result.summary}
          </p>
        </div>
      </div>
      {result.teacherNote && (
        <div className="teacher-note-box">
          <strong>
            {pick(
              lang,
              `Nhận xét từ giáo viên${result.teacherName ? ` (${result.teacherName})` : ""}:`,
              `Отзыв преподавателя${result.teacherName ? ` (${result.teacherName})` : ""}:`,
            )}
          </strong>{" "}
          {result.teacherNote}
        </div>
      )}
      {result.pendingReview > 0 && (
        <p className="status-note">
          {pick(
            lang,
            `Điểm phần đã chấm: ${result.gradedCount}/${exam.questions.length} câu. Còn ${result.pendingReview} câu viết/nói chưa có điểm, cần đối chiếu rubric hoặc chấm AI. Những câu này không bị tính 0.`,
            `Оценено ${result.gradedCount} из ${exam.questions.length} заданий. Ещё ${result.pendingReview} заданий на письмо/речь ожидают сверки с критериями или проверки ИИ (они не засчитываются как 0).`,
          )}
        </p>
      )}
      {result.skillScores && (
        <div className="skill-scores">
          {Object.entries(result.skillScores).map(([skill, item]) => (
            <section key={skill} className="panel skill-score">
              <span>{skillLabel(skill, lang)}</span>
              <strong>
                {item.score ?? "—"}
                <small>/100</small>
              </strong>
              <small>
                {pick(
                  lang,
                  `${item.graded}/${item.total} câu đã chấm`,
                  `${item.graded}/${item.total} оценено`,
                )}
              </small>
            </section>
          ))}
        </div>
      )}
      <div className="result-actions">
        <button className="primary" onClick={() => trainer.navigate("/portal")}>
          {pick(lang, "Luyện một bài mới", "Новый тест")}
        </button>
        <button className="secondary" onClick={() => setWrongOnly((x) => !x)}>
          {wrongOnly
            ? pick(lang, "Xem tất cả câu", "Все вопросы")
            : pick(lang, "Chỉ xem câu cần ôn", "Только с ошибками")}
        </button>
        <button
          className="secondary"
          onClick={() => trainer.navigate("/history")}
        >
          {pick(lang, "Xem lịch sử", "История")}
        </button>
      </div>
      {wrongOnly && correct === exam.questions.length && (
        <p role="status">
          {pick(
            lang,
            "Tất cả câu đều đạt điểm tối đa.",
            "Все задания выполнены без ошибок.",
          )}
        </p>
      )}
      {exam.questions.map((q, i) => {
        const item = result.items.find((x) => x.id === i);
        if (!item || (wrongOnly && item.score === 100)) return null;
        return (
          <article className="panel review-card" key={i}>
            <div className="review-head">
              <span>
                {pick(lang, `CÂU ${i + 1}`, `ВОПРОС ${i + 1}`)} ·{" "}
                {exerciseTypeLabel(q.type, lang)}
              </span>
              <span className={item.score === 100 ? "positive" : "negative"}>
                {item.needsReview
                  ? pick(lang, "Cần đối chiếu rubric", "Нужна сверка")
                  : item.score === 100
                    ? pick(lang, "✓ Chính xác", "✓ Верно")
                    : item.score === 0
                      ? pick(lang, "Cần ôn lại", "Повторить")
                      : pick(lang, "Đúng một phần", "Частично")}{" "}
                {Number.isFinite(item.score)
                  ? ` · ${Math.round(item.score)}/100`
                  : pick(lang, " · Chưa có điểm", " · Без балла")}
              </span>
            </div>
            {q.context && (
              <details>
                <summary className="tiny">
                  {pick(lang, "Xem ngữ liệu", "Показать текст")}
                </summary>
                <div className="context" lang="ru">
                  {q.context}
                </div>
              </details>
            )}
            <h3 lang="ru">{q.prompt}</h3>
            <QuestionMedia question={q} />
            {q.type === "speaking" &&
              (record?.recordings?.includes(i) ||
                (!record && trainer.speechDrafts[i])) && (
                <div className="speaking-panel">
                  <strong>
                    {pick(lang, "Bản ghi bài nói", "Аудиозапись ответа")}
                  </strong>
                  <audio
                    controls
                    preload="none"
                    src={
                      record
                        ? `/api/recordings/${record.id}/${i}`
                        : trainer.speechDrafts[i].url
                    }
                  />
                  <p className="tiny">
                    {pick(
                      lang,
                      "Điểm từ bản chép lời không đo chất lượng phát âm.",
                      "Оценка по тексту не измеряет качество произношения.",
                    )}
                  </p>
                </div>
              )}
            <div
              className={`answer-review ${item.score === 100 ? "good" : "bad"}`}
            >
              <strong>{pick(lang, "Bạn trả lời:", "Ваш ответ:")}</strong>{" "}
              <span lang="ru">
                {answers[i] || pick(lang, "(Chưa trả lời)", "(Нет ответа)")}
              </span>
            </div>
            {item.score < 100 && (
              <div className="answer-review good">
                <strong>
                  {isOpen(q)
                    ? pick(lang, "Bài tham khảo / gợi ý", "Образец / ориентир")
                    : pick(lang, "Đáp án", "Правильный ответ")}
                  :
                </strong>{" "}
                <span lang="ru">{item.correction}</span>
              </div>
            )}
            {q.rubric && <p className="rubric">{q.rubric}</p>}
            <p className="explanation">{item.feedback}</p>
            <div className="review-actions">
              {item.correction && item.correction.length <= 120 && (
                <SaveVocabButton
                  word={item.correction}
                  meaning=""
                  example={q.prompt?.slice(0, 200) || ""}
                  level={exam.level || "A1"}
                  source="exam-review"
                  compact
                />
              )}
              {chat.enabled && attemptId && (
                <button
                  className="secondary"
                  onClick={() =>
                    chat.askAbout({ attemptId, index: i, prompt: q.prompt })
                  }
                >
                  {pick(
                    lang,
                    "Hỏi giáo viên về câu này",
                    "Спросить преподавателя",
                  )}
                </button>
              )}
            </div>
          </article>
        );
      })}
      <p className="notice">
        {pick(
          lang,
          "Điểm luyện tập chỉ phản ánh nội dung bài này, không xác nhận trình độ CEFR tổng thể.",
          "Балл отражает только результат этого теста и не заменяет сертификацию ТРКИ/CEFR.",
        )}{" "}
        {saved
          ? pick(
              lang,
              "Lịch sử bài này đã được lưu trong MongoDB, có thể mở lại để xem chi tiết.",
              "Попытка сохранена в MongoDB — её можно открыть в истории.",
            )
          : pick(
              lang,
              "Chưa kết nối DB: chỉ lưu tóm tắt lịch sử trên trình duyệt.",
              "БД не подключена: сохранена только краткая локальная сводка.",
            )}
      </p>
    </>
  );
}
