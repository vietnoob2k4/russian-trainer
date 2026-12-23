"use client";

import { useEffect, useRef } from "react";
import { formatDate } from "@/lib/client/constants";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";
import { QuestionContent } from "./admin-rows";

export function DetailDialog({ detail, close }) {
  const { lang } = useTrainer();
  const ref = useRef(null);
  useEffect(() => {
    // Effects run twice in development; showModal() throws on an open dialog.
    if (!ref.current.open) ref.current.showModal();
  }, []);
  const exam = detail.exam || detail.record?.exam;
  return (
    <dialog
      className="admin-dialog"
      ref={ref}
      aria-labelledby="admin-detail-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClose={close}
    >
      <div className="admin-dialog-heading">
        <h2 id="admin-detail-title">
          {exam?.title || pick(lang, "Chi tiết", "Детали")}
        </h2>
        <button
          className="secondary"
          aria-label={pick(lang, "Đóng chi tiết", "Закрыть")}
          onClick={close}
        >
          ×
        </button>
      </div>
      {detail.exam ? (
        <>
          <p>
            {pick(lang, `${exam.count} câu`, `${exam.count} вопр.`)} ·{" "}
            {exam.level}
          </p>
          {exam.questions.map((q, i) => (
            <QuestionContent key={`${q.id}-${i}`} question={q} index={i} />
          ))}
        </>
      ) : (
        <>
          <p>
            {detail.record.username} · {formatDate(detail.record.date, lang)} ·{" "}
            {pick(lang, "Điểm:", "Балл:")}{" "}
            {detail.record.result.score ??
              pick(lang, "Chờ đánh giá", "Ожидает оценки")}
            /100
          </p>
          {exam.questions.map((q, i) => {
            const graded = detail.record.result.items?.find(
              (item) => item.id === i,
            );
            return (
              <article className="admin-question" key={i}>
                <strong>
                  {i + 1}. {q.prompt}
                </strong>
                {q.context && <p lang="ru">{q.context}</p>}
                <p>
                  {pick(lang, "Câu trả lời:", "Ответ:")}{" "}
                  <span lang="ru">
                    {detail.record.answers[i] ||
                      pick(lang, "Chưa trả lời", "Нет ответа")}
                  </span>
                </p>
                <p>
                  {pick(lang, "Điểm:", "Балл:")}{" "}
                  {graded?.score ??
                    pick(lang, "Chờ đánh giá", "Ожидает оценки")}
                </p>
                <p lang="ru">{graded?.correction}</p>
                <p>{graded?.feedback}</p>
              </article>
            );
          })}
        </>
      )}
    </dialog>
  );
}
