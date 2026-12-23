"use client";

import { useEffect, useState } from "react";
import { exerciseTypes, isChoice, isOpen } from "@/lib/shared/exercise-types";
import { ExerciseInput } from "./exercise-input";
import { QuestionMedia } from "./question-media";
import { useTrainer } from "@/providers/trainer-provider";

export function ExamScreen() {
  const {
    exam,
    connected,
    status,
    recordingActive,
    answers,
    checks,
    result,
    busy,
    error,
    changeAnswer,
    checkAnswer,
    submit,
    navigate,
  } = useTrainer();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState({});
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    setIndex(0);
    setRevealed({});
  }, [exam?.attemptId]);
  if (!exam || result)
    return (
      <section className="panel empty">
        <h2>{result ? "Bài này đã hoàn thành" : "Chưa có bài đang làm"}</h2>
        <p>Bài chưa nộp chỉ được giữ trong phiên trang hiện tại.</p>
        <button
          className="primary"
          onClick={() => navigate(result ? "/result" : "/portal")}
        >
          {result ? "Xem kết quả" : "Chọn một đề"}
        </button>
      </section>
    );
  const q = exam.questions[index];
  if (!q) return null;
  const locked = busy || recordingActive;
  const done = answers.filter((answer) => answer.trim()).length;
  const practice = exam.sessionMode !== "exam";
  const checked = practice ? checks[index] : null;
  function choose(option) {
    changeAnswer(index, option);
    if (practice) void checkAnswer(index, option);
  }
  return (
    <>
      <div className="exam-top">
        <div>
          <div className="eyebrow">
            {practice ? "HỌC QUA TỪNG CÂU TRẢ LỜI" : "TỰ KIỂM TRA KIẾN THỨC"}
          </div>
          <h1>{exam.title}</h1>
          <div className="exam-meta">
            <span className="badge">{practice ? "Luyện tập" : "Thi"}</span>
            <span className="badge">
              {exam.source === "random"
                ? "Đề ngẫu nhiên"
                : exam.mode === "sample"
                  ? "Bài mẫu"
                  : exam.source === "database"
                    ? "Đề đã lưu"
                    : "Đề AI mới"}
            </span>
            <span className="timer">
              {Math.max(0, Math.floor((now - exam.startedAt) / 60000))} phút
            </span>
          </div>
        </div>
        <button
          className="secondary"
          disabled={locked}
          onClick={() => navigate("/")}
        >
          Kết thúc bài
        </button>
      </div>
      <div className="exam-layout">
        <section className="panel question-card">
          <div className="question-header">
            <span>
              CÂU {index + 1} / {exam.questions.length}
            </span>
            <span>{exerciseTypes[q.type]?.label || "Điền câu trả lời"}</span>
          </div>
          {q.context && (
            <div className="context" lang="ru">
              {q.context}
            </div>
          )}
          <h2 id="question-prompt" lang="ru">
            {q.prompt}
          </h2>
          <QuestionMedia key={q.id} question={q} />
          <ExerciseInput
            question={q}
            index={index}
            answer={answers[index]}
            checked={checked}
            disabled={locked}
            onChange={(value) => changeAnswer(index, value)}
            onChoose={choose}
          />
          {practice && (!isChoice(q) || error) && (
            <button
              className="secondary spaced"
              disabled={locked}
              onClick={() => checkAnswer(index)}
            >
              {isOpen(q) && q.evaluation === "reference"
                ? "Xem rubric & bài tham khảo"
                : "Kiểm tra câu trả lời"}
            </button>
          )}
          {practice &&
            !isChoice(q) &&
            [
              "writing",
              "speaking",
              "translation",
              "reading_short",
              "dialogue",
            ].includes(q.type) &&
            connected && (
              <button
                className="secondary spaced"
                disabled={locked || !status?.ai}
                onClick={() => checkAnswer(index, answers[index], true)}
              >
                Chấm câu này bằng AI
              </button>
            )}
          {checked && (
            <div
              className={`instant-feedback ${checked.needsReview ? "review" : checked.score === 100 ? "good" : "bad"}`}
              role="status"
              aria-live="polite"
            >
              <strong>
                {checked.needsReview
                  ? "Cần đối chiếu rubric · chưa có điểm"
                  : checked.score === 100
                    ? "✓ Chính xác"
                    : checked.score === 0
                      ? "Chưa chính xác"
                      : "Đúng một phần"}
              </strong>
              {checked.score < 100 && (
                <p>
                  <b>{isOpen(q) ? "Bài tham khảo / gợi ý" : "Đáp án đúng"}:</b>{" "}
                  <span lang="ru">{checked.correction}</span>
                </p>
              )}
              <p>{checked.feedback}</p>
            </div>
          )}
          {busy && (
            <p role="status">
              {practice ? "Đang xử lý câu trả lời…" : "Đang chấm bài…"}
            </p>
          )}
          {practice && q.hint ? (
            <>
              <button
                className="hint-button"
                disabled={locked}
                aria-expanded={!!revealed[index]}
                onClick={() =>
                  setRevealed((old) => ({ ...old, [index]: !old[index] }))
                }
              >
                {revealed[index] ? "Ẩn gợi ý" : "Cho tôi một gợi ý"}
              </button>
              {revealed[index] && <div className="hint">{q.hint}</div>}
            </>
          ) : (
            <p className="tiny">
              {practice
                ? "Bạn đang luyện không gợi ý."
                : "Chế độ thi: đáp án và điểm chỉ hiện sau khi trả lời đủ câu và nộp bài."}
            </p>
          )}
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <div className="question-nav">
            <button
              className="secondary"
              disabled={locked || index === 0}
              onClick={() => setIndex((i) => i - 1)}
            >
              Câu trước
            </button>
            {index < exam.questions.length - 1 ? (
              <button
                className="primary"
                disabled={locked}
                onClick={() => setIndex((i) => i + 1)}
              >
                Câu tiếp theo
              </button>
            ) : (
              <button
                className="primary"
                disabled={locked || (!practice && done < answers.length)}
                onClick={() => submit()}
              >
                {practice
                  ? "Hoàn thành và xem tổng kết"
                  : "Nộp bài thi và xem điểm"}
              </button>
            )}
          </div>
          {index === exam.questions.length - 1 &&
            connected &&
            status?.ai &&
            exam.questions.some(
              (item) => isOpen(item) && item.evaluation === "reference",
            ) && (
              <button
                className="secondary full spaced"
                disabled={locked || (!practice && done < answers.length)}
                onClick={() => submit(true)}
              >
                Nộp và chấm phần tự luận bằng AI
              </button>
            )}
        </section>
        <aside>
          <section className="panel question-map">
            <h3>Hành trình của bạn</h3>
            <div className="map-grid">
              {exam.questions.map((_, i) => (
                <button
                  key={i}
                  className={`map-btn ${i === index ? "current" : ""} ${answers[i]?.trim() ? "answered" : ""}`}
                  disabled={locked}
                  aria-label={`Câu ${i + 1}${answers[i]?.trim() ? ", đã trả lời" : ""}`}
                  aria-current={i === index ? "step" : undefined}
                  onClick={() => setIndex(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="progress">
              <span
                style={{ width: `${(done / exam.questions.length) * 100}%` }}
              />
            </div>
            <p className="tiny">
              Đã trả lời {done}/{exam.questions.length} câu
            </p>
            <p className="tiny">
              {practice
                ? "Câu chọn đáp án hiện kết quả ngay; câu nhập tự do có nút kiểm tra."
                : "Trả lời tất cả câu hỏi trước khi nộp. Bạn có thể quay lại sửa đáp án."}
            </p>
          </section>
          <p className="notice">
            {exam.mode === "ai"
              ? "Câu tự luận có thể cần AI chấm; kết quả có thể cần xem xét lại."
              : "Câu đóng chấm theo đáp án. Viết/nói có rubric tham khảo hoặc chấm AI theo yêu cầu."}
          </p>
        </aside>
      </div>
    </>
  );
}
