"use client";

import { isChoice, isOpen } from "@/lib/shared/exercise-types";
import { SpeechRecorder } from "./speech-recorder";

export function ExerciseInput({
  question: q,
  index,
  answer,
  checked,
  disabled,
  onChange,
  onChoose,
}) {
  if (isChoice(q))
    return (
      <div className="options" role="group" aria-labelledby="question-prompt">
        {q.options.map((option, i) => (
          <button
            key={option}
            disabled={disabled}
            className={`option ${answer === option ? "selected" : ""} ${checked ? (option === checked.correction ? "answer-correct" : answer === option && checked.score < 100 ? "answer-incorrect" : "") : ""}`}
            aria-pressed={answer === option}
            onClick={() => onChoose(option)}
          >
            <span className="option-letter">{"ABCD"[i]}</span>
            <span lang="ru">{option}</span>
          </button>
        ))}
      </div>
    );
  const used = answer.trim().split(/\s+/).filter(Boolean);
  const available = (q.tokens || []).map((token, i) => {
    const totalBefore = q.tokens
      .slice(0, i + 1)
      .filter((x) => x === token).length;
    return {
      token,
      i,
      used: used.filter((x) => x === token).length >= totalBefore,
    };
  });
  return (
    <>
      {q.type === "speaking" && <SpeechRecorder key={index} index={index} />}
      {q.type === "ordering" && (
        <div className="word-order">
          <p className="tiny">
            Bấm các từ theo đúng thứ tự hoặc tự sửa câu ở ô bên dưới.
          </p>
          <div className="word-bank">
            {available.map(({ token, i, used }) => (
              <button
                className="secondary"
                key={i}
                disabled={disabled || used}
                onClick={() =>
                  onChange([...usedWords(answer), token].join(" "))
                }
                lang="ru"
              >
                {token}
              </button>
            ))}
          </div>
          <button
            className="secondary spaced"
            disabled={disabled || !answer}
            onClick={() => onChange(used.slice(0, -1).join(" "))}
          >
            Bỏ từ cuối
          </button>
        </div>
      )}
      {q.rubric && (
        <div className="rubric">
          <strong>Tiêu chí làm bài</strong>
          <p>{q.rubric}</p>
        </div>
      )}
      <label className="field-label" htmlFor="answer">
        {q.type === "speaking"
          ? "Bản chép lời câu trả lời của bạn"
          : "Câu trả lời của bạn"}
      </label>
      <textarea
        id="answer"
        className={`answer-input ${isOpen(q) ? "writing" : ""}`}
        disabled={disabled}
        maxLength={5000}
        lang="ru"
        aria-describedby="question-prompt"
        placeholder={
          q.type === "speaking"
            ? "Nói, nghe lại và nhập lời nói; hoặc dùng nút chép lời AI…"
            : "Nhập tiếng Nga tại đây…"
        }
        value={answer}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="tiny">
        {answer.trim() ? answer.trim().split(/\s+/).length : 0} từ · tối đa
        5.000 ký tự
      </div>
    </>
  );
}
function usedWords(answer) {
  return answer.trim().split(/\s+/).filter(Boolean);
}
