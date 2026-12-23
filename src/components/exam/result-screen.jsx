"use client";

import { useState } from "react";
import {
  exerciseTypes,
  isOpen,
  skillLabels,
} from "@/lib/shared/exercise-types";
import { QuestionMedia } from "./question-media";
import { useTrainer } from "@/providers/trainer-provider";
import { formatDate } from "@/lib/client/constants";

export function ResultScreen({ record }) {
  const trainer = useTrainer();
  const [wrongOnly, setWrongOnly] = useState(false);
  const { exam, answers, result } = record || trainer;
  if (!exam || !result)
    return (
      <section className="panel empty">
        <h2>Chưa có kết quả bài làm</h2>
        <button
          className="primary"
          onClick={() => trainer.navigate("/history")}
        >
          Xem lịch sử làm bài
        </button>
      </section>
    );
  const correct = result.items.filter((x) => x.score === 100).length;
  const saved = !!record || result.historySaved;
  return (
    <>
      <div className="eyebrow">BẠN ĐÃ HOÀN THÀNH BUỔI LUYỆN</div>
      <h1>
        Mỗi lần thử, <em>một bước tiến.</em>
      </h1>
      <p className="lead">
        {exam.title} · {exam.sessionMode === "exam" ? "Thi" : "Luyện tập"} ·{" "}
        {result.gradedBy}
      </p>
      {record && (
        <p className="tiny">
          Hoàn thành: {formatDate(record.date)} ·{" "}
          {Math.floor(record.seconds / 60)} phút {record.seconds % 60} giây
        </p>
      )}
      <div className="result-hero">
        <div className="score-ring">
          <b>{result.score ?? "—"}</b>
          <small>trên 100 điểm</small>
        </div>
        <div>
          <h2>
            {result.score === null
              ? "Đối chiếu phần tự luận theo rubric"
              : result.score >= 80
                ? "Bạn làm tốt lắm!"
                : result.score >= 50
                  ? "Bạn đang tiến bộ."
                  : "Cùng ôn lại từng bước nhé."}
          </h2>
          <p>
            {correct}/{exam.questions.length} câu đạt điểm tối đa.
            <br />
            {result.summary}
          </p>
        </div>
      </div>
      {result.pendingReview > 0 && (
        <p className="status-note">
          Điểm phần đã chấm: {result.gradedCount}/{exam.questions.length} câu.
          Còn {result.pendingReview} câu viết/nói chưa có điểm, cần đối chiếu
          rubric hoặc chấm AI. Những câu này không bị tính 0.
        </p>
      )}
      {result.skillScores && (
        <div className="skill-scores">
          {Object.entries(result.skillScores).map(([skill, item]) => (
            <section key={skill} className="panel skill-score">
              <span>{skillLabels[skill] || skill}</span>
              <strong>
                {item.score ?? "—"}
                <small>/100</small>
              </strong>
              <small>
                {item.graded}/{item.total} câu đã chấm
              </small>
            </section>
          ))}
        </div>
      )}
      <div className="result-actions">
        <button className="primary" onClick={() => trainer.navigate("/portal")}>
          Luyện một bài mới
        </button>
        <button className="secondary" onClick={() => setWrongOnly((x) => !x)}>
          {wrongOnly ? "Xem tất cả câu" : "Chỉ xem câu cần ôn"}
        </button>
        <button
          className="secondary"
          onClick={() => trainer.navigate("/history")}
        >
          Xem lịch sử
        </button>
      </div>
      {wrongOnly && correct === exam.questions.length && (
        <p role="status">Tất cả câu đều đạt điểm tối đa.</p>
      )}
      {exam.questions.map((q, i) => {
        const item = result.items.find((x) => x.id === i);
        if (!item || (wrongOnly && item.score === 100)) return null;
        return (
          <article className="panel review-card" key={i}>
            <div className="review-head">
              <span>
                CÂU {i + 1} · {exerciseTypes[q.type]?.label}
              </span>
              <span className={item.score === 100 ? "positive" : "negative"}>
                {item.needsReview
                  ? "Cần đối chiếu rubric"
                  : item.score === 100
                    ? "✓ Chính xác"
                    : item.score === 0
                      ? "Cần ôn lại"
                      : "Đúng một phần"}{" "}
                {Number.isFinite(item.score)
                  ? ` · ${Math.round(item.score)}/100`
                  : " · Chưa có điểm"}
              </span>
            </div>
            {q.context && (
              <details>
                <summary className="tiny">Xem ngữ liệu</summary>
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
                  <strong>Bản ghi bài nói</strong>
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
                    Điểm từ bản chép lời không đo chất lượng phát âm.
                  </p>
                </div>
              )}
            <div
              className={`answer-review ${item.score === 100 ? "good" : "bad"}`}
            >
              <strong>Bạn trả lời:</strong>{" "}
              <span lang="ru">{answers[i] || "(Chưa trả lời)"}</span>
            </div>
            {item.score < 100 && (
              <div className="answer-review good">
                <strong>
                  {isOpen(q) ? "Bài tham khảo / gợi ý" : "Đáp án"}:
                </strong>{" "}
                <span lang="ru">{item.correction}</span>
              </div>
            )}
            {q.rubric && <p className="rubric">{q.rubric}</p>}
            <p className="explanation">{item.feedback}</p>
          </article>
        );
      })}
      <p className="notice">
        Điểm luyện tập chỉ phản ánh nội dung bài này, không xác nhận trình độ
        CEFR tổng thể.{" "}
        {saved
          ? "Lịch sử bài này đã được lưu trong MongoDB, có thể mở lại để xem chi tiết."
          : "Chưa kết nối DB: chỉ lưu tóm tắt lịch sử trên trình duyệt."}
      </p>
    </>
  );
}
