"use client";

import { useEffect, useRef } from "react";
import { formatDate } from "@/lib/client/constants";
import { QuestionContent } from "./admin-rows";

export function DetailDialog({ detail, close }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.showModal();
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
        <h2 id="admin-detail-title">{exam?.title || "Chi tiết"}</h2>
        <button
          className="secondary"
          aria-label="Đóng chi tiết"
          onClick={close}
        >
          ×
        </button>
      </div>
      {detail.exam ? (
        <>
          <p>
            {exam.count} câu · {exam.level}
          </p>
          {exam.questions.map((q, i) => (
            <QuestionContent key={`${q.id}-${i}`} question={q} index={i} />
          ))}
        </>
      ) : (
        <>
          <p>
            {detail.record.username} · {formatDate(detail.record.date)} · Điểm:{" "}
            {detail.record.result.score ?? "Chờ đánh giá"}/100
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
                  Câu trả lời:{" "}
                  <span lang="ru">
                    {detail.record.answers[i] || "Chưa trả lời"}
                  </span>
                </p>
                <p>Điểm: {graded?.score ?? "Chờ đánh giá"}</p>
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
