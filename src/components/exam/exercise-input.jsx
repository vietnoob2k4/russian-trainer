"use client";

import { isChoice, isOpen } from "@/lib/shared/exercise-types";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";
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
  const { lang } = useTrainer();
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
            {pick(
              lang,
              "Bấm các từ theo đúng thứ tự hoặc tự sửa câu ở ô bên dưới.",
              "Нажимайте на слова в нужном порядке или отредактируйте фразу в поле ниже.",
            )}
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
            {pick(lang, "Bỏ từ cuối", "Убрать последнее слово")}
          </button>
        </div>
      )}
      {q.rubric && (
        <div className="rubric">
          <strong>
            {pick(lang, "Tiêu chí làm bài", "Критерии выполнения")}
          </strong>
          <p>{q.rubric}</p>
        </div>
      )}
      <label className="field-label" htmlFor="answer">
        {q.type === "speaking"
          ? pick(
              lang,
              "Bản chép lời câu trả lời của bạn",
              "Расшифровка вашего ответа",
            )
          : pick(lang, "Câu trả lời của bạn", "Ваш ответ")}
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
            ? pick(
                lang,
                "Nói, nghe lại và nhập lời nói; hoặc dùng nút chép lời AI…",
                "Произнесите ответ, прослушайте запись и введите текст или нажмите распознавание ИИ…",
              )
            : pick(lang, "Nhập tiếng Nga tại đây…", "Введите ответ по-русски…")
        }
        value={answer}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="tiny">
        {pick(
          lang,
          `${answer.trim() ? answer.trim().split(/\s+/).length : 0} từ · tối đa 5.000 ký tự`,
          `${answer.trim() ? answer.trim().split(/\s+/).length : 0} сл. · макс. 5 000 символов`,
        )}
      </div>
    </>
  );
}
function usedWords(answer) {
  return answer.trim().split(/\s+/).filter(Boolean);
}
