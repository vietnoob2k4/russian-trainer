"use client";

import { useEffect, useRef, useState } from "react";
import { isChoice, isOpen } from "@/lib/shared/exercise-types";
import { exerciseTypeLabel, pick } from "@/lib/shared/i18n";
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
    lang,
  } = useTrainer();
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState({});
  const [now, setNow] = useState(Date.now);
  const mapRef = useRef(null);
  const cardRef = useRef(null);
  const autoSubmittedRef = useRef(null);
  const hasDeadline = Number.isFinite(exam?.deadlineAt);
  const remainingMs = hasDeadline ? Math.max(0, exam.deadlineAt - now) : null;
  const remainingSec =
    remainingMs !== null ? Math.ceil(remainingMs / 1000) : null;
  // On small screens the question map is a one-line strip: keep the current
  // number visible, and bring a new question's start back into view.
  useEffect(() => {
    const map = mapRef.current;
    const current = map?.children[index];
    if (map && current)
      map.scrollLeft =
        current.offsetLeft -
        map.offsetLeft -
        (map.clientWidth - current.clientWidth) / 2;
    if (cardRef.current?.getBoundingClientRect().top < 0)
      cardRef.current.scrollIntoView({ block: "start" });
  }, [index]);
  useEffect(() => {
    const timer = setInterval(
      () => setNow(Date.now()),
      hasDeadline ? 1000 : 15000,
    );
    return () => clearInterval(timer);
  }, [hasDeadline]);
  useEffect(() => {
    if (
      !exam ||
      result ||
      !hasDeadline ||
      remainingMs > 0 ||
      busy ||
      recordingActive ||
      autoSubmittedRef.current === exam.attemptId
    )
      return;
    autoSubmittedRef.current = exam.attemptId;
    void submit(false, { force: true });
  }, [exam, result, hasDeadline, remainingMs, busy, recordingActive, submit]);
  useEffect(() => {
    setIndex(0);
    setRevealed({});
    autoSubmittedRef.current = null;
  }, [exam?.attemptId]);
  if (!exam || result)
    return (
      <section className="panel empty">
        <h2>
          {result
            ? pick(lang, "Bài này đã hoàn thành", "Этот тест уже завершён")
            : pick(lang, "Chưa có bài đang làm", "Нет активного задания")}
        </h2>
        <p>
          {pick(
            lang,
            "Bài chưa nộp được lưu nháp theo tài khoản khi có kết nối MongoDB và tự khôi phục trong vài giờ sau đó.",
            "Неотправленный тест сохраняется как черновик аккаунта при подключённой MongoDB и восстанавливается в течение нескольких часов.",
          )}
        </p>
        <button
          className="primary"
          onClick={() => navigate(result ? "/result" : "/portal")}
        >
          {result
            ? pick(lang, "Xem kết quả", "Посмотреть результаты")
            : pick(lang, "Chọn một đề", "Выбрать тест")}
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
            {practice
              ? pick(
                  lang,
                  "HỌC QUA TỪNG CÂU TRẢ LỜI",
                  "ОБУЧЕНИЕ НА КАЖДОМ ОТВЕТЕ",
                )
              : pick(lang, "TỰ KIỂM TRA KIẾN THỨC", "ПРОВЕРКА ЗНАНИЙ")}
          </div>
          <h1>{exam.title}</h1>
          <div className="exam-meta">
            <span className="badge">
              {practice
                ? pick(lang, "Luyện tập", "Тренировка")
                : pick(lang, "Thi", "Экзамен")}
            </span>
            <span className="badge">
              {exam.source === "mistakes"
                ? pick(lang, "Ôn câu sai", "Работа над ошибками")
                : exam.source === "random"
                  ? pick(lang, "Đề ngẫu nhiên", "Случайный тест")
                  : exam.mode === "sample"
                    ? pick(lang, "Bài mẫu", "Базовый тест")
                    : exam.source === "database"
                      ? pick(lang, "Đề đã lưu", "Из базы")
                      : pick(lang, "Đề AI mới", "Новый тест ИИ")}
            </span>
            {hasDeadline ? (
              <span
                className={`timer exam-countdown${remainingSec <= 60 ? " is-urgent" : remainingSec <= 300 ? " is-warning" : ""}`}
                role="timer"
                aria-live="off"
              >
                ◷{" "}
                {`${String(Math.floor(remainingSec / 60)).padStart(2, "0")}:${String(remainingSec % 60).padStart(2, "0")}`}
              </span>
            ) : (
              <span className="timer">
                {pick(
                  lang,
                  `${Math.max(0, Math.floor((now - exam.startedAt) / 60000))} phút`,
                  `${Math.max(0, Math.floor((now - exam.startedAt) / 60000))} мин`,
                )}
              </span>
            )}
          </div>
        </div>
        <button
          className="secondary"
          disabled={locked}
          onClick={() => navigate("/portal")}
        >
          {pick(lang, "Kết thúc bài", "Выйти из теста")}
        </button>
      </div>
      <div className="exam-layout">
        <section className="panel question-card" ref={cardRef}>
          <div className="question-header">
            <span>
              {pick(
                lang,
                `CÂU ${index + 1} / ${exam.questions.length}`,
                `ВОПРОС ${index + 1} / ${exam.questions.length}`,
              )}
            </span>
            <span>
              {exerciseTypeLabel(q.type, lang) ||
                pick(lang, "Điền câu trả lời", "Ввод ответа")}
            </span>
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
                ? pick(
                    lang,
                    "Xem rubric & bài tham khảo",
                    "Показать критерии и образец",
                  )
                : pick(lang, "Kiểm tra câu trả lời", "Проверить ответ")}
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
                {pick(lang, "Chấm câu này bằng AI", "Проверить с помощью ИИ")}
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
                  ? pick(
                      lang,
                      "Cần đối chiếu rubric · chưa có điểm",
                      "Требуется сверка с критериями · без балла",
                    )
                  : checked.score === 100
                    ? pick(lang, "✓ Chính xác", "✓ Верно")
                    : checked.score === 0
                      ? pick(lang, "Chưa chính xác", "Неверно")
                      : pick(lang, "Đúng một phần", "Частично верно")}
              </strong>
              {checked.score < 100 && (
                <p>
                  <b>
                    {isOpen(q)
                      ? pick(
                          lang,
                          "Bài tham khảo / gợi ý",
                          "Образец / ориентир",
                        )
                      : pick(lang, "Đáp án đúng", "Правильный ответ")}
                    :
                  </b>{" "}
                  <span lang="ru">{checked.correction}</span>
                </p>
              )}
              <p>{checked.feedback}</p>
            </div>
          )}
          {busy && (
            <p role="status">
              {practice
                ? pick(lang, "Đang xử lý câu trả lời…", "Проверяем ответ…")
                : pick(lang, "Đang chấm bài…", "Оцениваем тест…")}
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
                {revealed[index]
                  ? pick(lang, "Ẩn gợi ý", "Скрыть подсказку")
                  : pick(lang, "Cho tôi một gợi ý", "Показать подсказку")}
              </button>
              {revealed[index] && <div className="hint">{q.hint}</div>}
            </>
          ) : (
            <p className="tiny">
              {practice
                ? pick(
                    lang,
                    "Bạn đang luyện không gợi ý.",
                    "Режим тренировки без подсказок.",
                  )
                : pick(
                    lang,
                    "Chế độ thi: đáp án và điểm chỉ hiện sau khi trả lời đủ câu và nộp bài.",
                    "Режим экзамена: ответы и баллы появятся после отправки всех заданий.",
                  )}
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
              {pick(lang, "Câu trước", "Предыдущий")}
            </button>
            {index < exam.questions.length - 1 ? (
              <button
                className="primary"
                disabled={locked}
                onClick={() => setIndex((i) => i + 1)}
              >
                {pick(lang, "Câu tiếp theo", "Следующий")}
              </button>
            ) : (
              <button
                className="primary"
                disabled={locked || (!practice && done < answers.length)}
                onClick={() => submit()}
              >
                {practice
                  ? pick(
                      lang,
                      "Hoàn thành và xem tổng kết",
                      "Завершить и посмотреть итоги",
                    )
                  : pick(
                      lang,
                      "Nộp bài thi và xem điểm",
                      "Сдать экзамен и узнать балл",
                    )}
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
                {pick(
                  lang,
                  "Nộp và chấm phần tự luận bằng AI",
                  "Отправить и проверить открытые задания с ИИ",
                )}
              </button>
            )}
        </section>
        <aside>
          <section className="panel question-map">
            <h3>{pick(lang, "Hành trình của bạn", "Ваш прогресс")}</h3>
            <div className="map-grid" ref={mapRef}>
              {exam.questions.map((_, i) => (
                <button
                  key={i}
                  className={`map-btn ${i === index ? "current" : ""} ${answers[i]?.trim() ? "answered" : ""}`}
                  disabled={locked}
                  aria-label={pick(
                    lang,
                    `Câu ${i + 1}${answers[i]?.trim() ? ", đã trả lời" : ""}`,
                    `Вопрос ${i + 1}${answers[i]?.trim() ? ", есть ответ" : ""}`,
                  )}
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
              {pick(
                lang,
                `Đã trả lời ${done}/${exam.questions.length} câu`,
                `Отвечено: ${done} из ${exam.questions.length}`,
              )}
            </p>
            <p className="tiny">
              {practice
                ? pick(
                    lang,
                    "Câu chọn đáp án hiện kết quả ngay; câu nhập tự do có nút kiểm tra.",
                    "В тестовых заданиях ответ проверяется сразу; в открытых используйте кнопку проверки.",
                  )
                : pick(
                    lang,
                    "Trả lời tất cả câu hỏi trước khi nộp. Bạn có thể quay lại sửa đáp án.",
                    "Ответьте на все вопросы перед отправкой. К любому вопросу можно вернуться.",
                  )}
            </p>
          </section>
          <p className="notice">
            {exam.mode === "ai"
              ? pick(
                  lang,
                  "Câu tự luận có thể cần AI chấm; kết quả có thể cần xem xét lại.",
                  "Открытые задания можно проверить с помощью ИИ; оценку стоит перепроверять.",
                )
              : pick(
                  lang,
                  "Câu đóng chấm theo đáp án. Viết/nói có rubric tham khảo hoặc chấm AI theo yêu cầu.",
                  "Закрытые задания проверяются по ключу. Для письма и речи доступны критерии или ИИ.",
                )}
          </p>
        </aside>
      </div>
    </>
  );
}
