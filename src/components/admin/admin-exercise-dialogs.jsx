"use client";

import { useState } from "react";
import { exerciseTypes, isChoice } from "@/lib/shared/exercise-types";
import { exerciseTypeLabel, pick } from "@/lib/shared/i18n";
import { formatDate } from "@/lib/client/constants";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

function OriginBadge({ origin, lang }) {
  if (origin === "sample") {
    return (
      <span className="admin-status-pill is-success">
        {pick(lang, "Bộ mẫu", "Шаблон")}
      </span>
    );
  }
  if (origin === "admin") {
    return (
      <span className="admin-status-pill is-warning">
        {pick(lang, "Quản trị tạo", "Админ")}
      </span>
    );
  }
  return (
    <span className="admin-status-pill is-muted">{pick(lang, "AI", "ИИ")}</span>
  );
}

function QuestionFields({ value, onChange, lang }) {
  const choiceMode = isChoice({ type: value.type });
  return (
    <div className="admin-qbuilder-grid">
      <label className="admin-field">
        <span>{pick(lang, "Loại bài tập", "Тип задания")}</span>
        <select
          value={value.type}
          onChange={(e) => onChange({ ...value, type: e.target.value })}
        >
          {Object.entries(exerciseTypes).map(([key, item]) => (
            <option key={key} value={key}>
              {exerciseTypeLabel(key, lang) || item.label}
            </option>
          ))}
        </select>
      </label>

      <label className="admin-field">
        <span>{pick(lang, "Câu hỏi / Yêu cầu", "Текст вопроса")} *</span>
        <input
          type="text"
          required
          maxLength={1000}
          value={value.prompt}
          onChange={(e) => onChange({ ...value, prompt: e.target.value })}
          placeholder={pick(
            lang,
            "Ví dụ: Это ___ сестра. hoặc Hãy dịch sang tiếng Nga…",
            "Например: Это ___ сестра.",
          )}
        />
      </label>

      <label className="admin-field">
        <span>{pick(lang, "Ngữ cảnh / Đoạn đọc (nếu có)", "Контекст")}</span>
        <textarea
          rows={2}
          maxLength={2500}
          value={value.context}
          onChange={(e) => onChange({ ...value, context: e.target.value })}
          placeholder={pick(
            lang,
            "Đoạn văn tiếng Nga hoặc tình huống giao tiếp…",
            "Текст на русском языке…",
          )}
        />
      </label>

      {choiceMode && (
        <label className="admin-field">
          <span>
            {pick(
              lang,
              "Các phương án (mỗi dòng 1 phương án, 2–6 dòng)",
              "Варианты (по одному в строке)",
            )}{" "}
            *
          </span>
          <textarea
            rows={4}
            value={value.optionsText}
            onChange={(e) =>
              onChange({ ...value, optionsText: e.target.value })
            }
            placeholder={"мой\nмоя\nмоё\nмои"}
          />
        </label>
      )}

      <label className="admin-field">
        <span>
          {choiceMode
            ? pick(lang, "Đáp án đúng", "Правильный ответ")
            : pick(lang, "Đáp án / Bài mẫu chuẩn", "Ответ / Образец")}{" "}
          *
        </span>
        <input
          type="text"
          required
          maxLength={2000}
          value={value.answer}
          onChange={(e) => onChange({ ...value, answer: e.target.value })}
          placeholder={pick(lang, "Nhập đáp án đúng…", "Введите ответ…")}
        />
      </label>

      <div className="admin-qbuilder-two">
        <label className="admin-field">
          <span>{pick(lang, "Gợi ý (tuỳ chọn)", "Подсказка")}</span>
          <input
            type="text"
            maxLength={500}
            value={value.hint}
            onChange={(e) => onChange({ ...value, hint: e.target.value })}
          />
        </label>
        <label className="admin-field">
          <span>{pick(lang, "Giải thích đáp án", "Пояснение")}</span>
          <input
            type="text"
            maxLength={1000}
            value={value.explanation}
            onChange={(e) =>
              onChange({ ...value, explanation: e.target.value })
            }
          />
        </label>
      </div>
    </div>
  );
}

const emptyQuestionDraft = () => ({
  type: "choice",
  prompt: "",
  context: "",
  optionsText: "",
  answer: "",
  hint: "",
  explanation: "",
});

function parseQuestionDraft(draft) {
  const options = String(draft.optionsText || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    type: draft.type,
    prompt: draft.prompt.trim(),
    context: draft.context.trim(),
    options,
    answer: draft.answer.trim(),
    hint: draft.hint.trim(),
    explanation: draft.explanation.trim(),
  };
}

export function ExamDetailDialog({
  exam,
  canManage,
  onClose,
  onSaved,
  api,
  lang,
}) {
  const [title, setTitle] = useState(exam.title || "");
  const [topic, setTopic] = useState(exam.topic || "Tổng hợp");
  const [level, setLevel] = useState(exam.level || "A1");
  const [showAddQ, setShowAddQ] = useState(false);
  const [newQ, setNewQ] = useState(emptyQuestionDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function saveMeta(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/api/admin/exams", {
        action: "update",
        id: exam.id,
        title: title.trim(),
        topic: topic.trim(),
        level,
      });
      setMessage(
        pick(lang, "Đã cập nhật thông tin bài tập.", "Тест обновлён."),
      );
      await onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleArchive() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/api/admin/exams", {
        action: "update",
        id: exam.id,
        archived: !exam.archived,
      });
      await onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddQuestion(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/api/admin/exams", {
        action: "update",
        id: exam.id,
        addQuestion: parseQuestionDraft(newQ),
      });
      setNewQ(emptyQuestionDraft());
      setShowAddQ(false);
      setMessage(
        pick(lang, "Đã thêm câu hỏi vào bài tập.", "Вопрос добавлен."),
      );
      await onSaved(exam.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeQuestion(qid) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/api/admin/exams", {
        action: "update",
        id: exam.id,
        removeQuestionId: qid,
      });
      setMessage(
        pick(lang, "Đã gỡ câu hỏi khỏi bài tập.", "Вопрос убран из теста."),
      );
      await onSaved(exam.id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-modal-backdrop" role="presentation">
      <div
        className="admin-modal-card is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="exam-detail-title"
      >
        <div className="admin-dialog-top">
          <div>
            <span className="admin-eyebrow">
              {pick(lang, "CHI TIẾT BÀI TẬP & ĐÁP ÁN", "ДЕТАЛИ ЗАДАНИЯ")}
            </span>
            <h3 id="exam-detail-title">{exam.title}</h3>
          </div>
          <button
            type="button"
            className="admin-btn-outline is-sm"
            onClick={onClose}
          >
            {pick(lang, "Đóng", "Закрыть")}
          </button>
        </div>

        <div className="admin-detail-banner">
          <div className="admin-detail-identity">
            <strong>{exam.title}</strong>
            <span className="admin-detail-sub">
              <b>{exam.level}</b>
              <span>·</span>
              <span>
                {exam.count} {pick(lang, "câu hỏi", "вопр.")}
              </span>
              <span>·</span>
              <span>{exam.topic}</span>
            </span>
          </div>
          <div className="admin-role-tags">
            <OriginBadge origin={exam.origin} lang={lang} />
            <span
              className={`admin-status-pill ${exam.archived ? "is-muted" : "is-success"}`}
            >
              {exam.archived
                ? pick(lang, "Đã ẩn", "Скрыт")
                : pick(lang, "Đang hiển thị", "Активен")}
            </span>
          </div>
        </div>

        <dl className="admin-detail-grid">
          <div className="admin-detail-cell">
            <span>{pick(lang, "Mã bài tập", "ID теста")}</span>
            <strong className="is-accent">{exam.id}</strong>
          </div>
          <div className="admin-detail-cell">
            <span>{pick(lang, "Ngày tạo", "Создан")}</span>
            <strong>
              {exam.createdAt
                ? formatDate(exam.createdAt, lang)
                : pick(lang, "Chưa rõ", "Неизвестно")}
            </strong>
          </div>
        </dl>

        {message && (
          <div className="admin-alert is-success" role="status">
            {message}
          </div>
        )}
        {error && (
          <div className="admin-alert is-error" role="alert">
            {error}
          </div>
        )}

        {canManage && (
          <form className="admin-dialog-section" onSubmit={saveMeta}>
            <h4>
              {pick(lang, "Chỉnh sửa thông tin bài tập", "Редактировать")}
            </h4>
            <div className="admin-qbuilder-three">
              <label className="admin-field">
                <span>{pick(lang, "Tiêu đề bài tập", "Название")}</span>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label className="admin-field">
                <span>{pick(lang, "Chủ đề", "Тема")}</span>
                <input
                  type="text"
                  maxLength={80}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                />
              </label>
              <label className="admin-field">
                <span>{pick(lang, "Trình độ", "Уровень")}</span>
                <select
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                >
                  {LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="admin-inline-actions">
              <button
                type="submit"
                className="admin-btn-primary is-sm"
                disabled={busy}
              >
                {pick(lang, "Lưu thay đổi", "Сохранить")}
              </button>
              <button
                type="button"
                className="admin-btn-outline is-sm"
                disabled={busy}
                onClick={toggleArchive}
              >
                {exam.archived
                  ? pick(lang, "Khôi phục vào kho", "Восстановить")
                  : pick(lang, "Ẩn khỏi kho học", "Скрыть из базы")}
              </button>
              <button
                type="button"
                className="admin-btn-outline is-sm"
                disabled={busy}
                onClick={() => setShowAddQ((v) => !v)}
              >
                {showAddQ
                  ? pick(lang, "Đóng biểu mẫu câu hỏi", "Скрыть форму")
                  : `+ ${pick(lang, "Thêm câu hỏi vào đề", "Добавить вопрос")}`}
              </button>
            </div>
          </form>
        )}

        {showAddQ && canManage && (
          <form className="admin-dialog-section" onSubmit={handleAddQuestion}>
            <h4>{pick(lang, "Câu hỏi mới", "Новый вопрос")}</h4>
            <QuestionFields value={newQ} onChange={setNewQ} lang={lang} />
            <div className="admin-modal-actions">
              <button
                type="submit"
                className="admin-btn-primary is-sm"
                disabled={busy}
              >
                {pick(lang, "Thêm vào bài tập", "Добавить в тест")}
              </button>
            </div>
          </form>
        )}

        <div className="admin-dialog-section">
          <h4>
            {pick(
              lang,
              `Danh sách câu hỏi (${exam.questions?.length || 0})`,
              `Вопросы (${exam.questions?.length || 0})`,
            )}
          </h4>
          <div className="admin-question-list">
            {(exam.questions || []).map((q, idx) => (
              <article key={`${q.id}-${idx}`} className="admin-question-item">
                <div className="admin-question-item-head">
                  <div>
                    <strong>
                      {idx + 1}.{" "}
                      {q.prompt ||
                        pick(
                          lang,
                          "Thiếu nội dung câu hỏi",
                          "Вопрос не найден",
                        )}
                    </strong>
                    <div className="admin-question-meta">
                      <span className="admin-chip">
                        {exerciseTypeLabel(q.type, lang) || q.type}
                      </span>
                    </div>
                  </div>
                  {canManage && (exam.questions?.length || 0) > 1 && (
                    <button
                      type="button"
                      className="admin-btn-text-danger"
                      disabled={busy}
                      onClick={() => removeQuestion(q.id)}
                    >
                      {pick(lang, "Gỡ câu", "Убрать")}
                    </button>
                  )}
                </div>
                {q.context && (
                  <p className="admin-question-context" lang="ru">
                    {q.context}
                  </p>
                )}
                {!!q.options?.length && (
                  <p className="admin-question-options" lang="ru">
                    {q.options.join(" · ")}
                  </p>
                )}
                <p className="admin-question-answer">
                  <b>{pick(lang, "Đáp án:", "Ответ:")}</b>{" "}
                  <span lang="ru">{q.answer || "—"}</span>
                </p>
                {q.audioText && (
                  <p className="admin-muted-note" lang="ru">
                    {pick(lang, "Kịch bản nghe:", "Аудиотекст:")} {q.audioText}
                  </p>
                )}
                {q.explanation && (
                  <p className="admin-muted-note">{q.explanation}</p>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function CreateExamDialog({ onClose, onCreated, api, lang }) {
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("Tổng hợp");
  const [level, setLevel] = useState("A1");
  const [items, setItems] = useState([emptyQuestionDraft()]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/exams", {
        action: "create",
        title: title.trim(),
        topic: topic.trim() || "Tổng hợp",
        level,
        questions: items.map(parseQuestionDraft),
      });
      await onCreated();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-modal-backdrop" role="presentation">
      <form
        className="admin-modal-card is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-exam-title"
        onSubmit={handleSubmit}
      >
        <div className="admin-dialog-top">
          <div>
            <span className="admin-eyebrow">
              {pick(lang, "TẠO BÀI TẬP MỚI", "НОВОЕ ЗАДАНИЕ")}
            </span>
            <h3 id="create-exam-title">
              {pick(lang, "Tạo bộ bài tập / đề luyện", "Создать тест")}
            </h3>
          </div>
          <button
            type="button"
            className="admin-btn-outline is-sm"
            onClick={onClose}
          >
            {pick(lang, "Đóng", "Закрыть")}
          </button>
        </div>

        <div className="admin-qbuilder-three">
          <label className="admin-field">
            <span>{pick(lang, "Tiêu đề bài tập", "Название")} *</span>
            <input
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={pick(
                lang,
                "Ví dụ: Ôn tập biến cách danh từ A1",
                "Например: Падежи существительных A1",
              )}
            />
          </label>
          <label className="admin-field">
            <span>{pick(lang, "Chủ đề", "Тема")}</span>
            <input
              type="text"
              maxLength={80}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </label>
          <label className="admin-field">
            <span>{pick(lang, "Trình độ", "Уровень")}</span>
            <select value={level} onChange={(e) => setLevel(e.target.value)}>
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>

        {error && (
          <div className="admin-alert is-error" role="alert">
            {error}
          </div>
        )}

        <div className="admin-dialog-section">
          <div className="admin-question-item-head">
            <h4>
              {pick(
                lang,
                `Danh sách câu hỏi (${items.length})`,
                `Вопросы (${items.length})`,
              )}
            </h4>
            <button
              type="button"
              className="admin-btn-outline is-sm"
              onClick={() => setItems((old) => [...old, emptyQuestionDraft()])}
            >
              + {pick(lang, "Thêm câu", "Добавить вопрос")}
            </button>
          </div>
          {items.map((item, idx) => (
            <div key={idx} className="admin-question-item">
              <div className="admin-question-item-head">
                <strong>
                  {pick(lang, `Câu #${idx + 1}`, `Вопрос №${idx + 1}`)}
                </strong>
                {items.length > 1 && (
                  <button
                    type="button"
                    className="admin-btn-text-danger"
                    onClick={() =>
                      setItems((old) => old.filter((_, i) => i !== idx))
                    }
                  >
                    {pick(lang, "Xóa", "Удалить")}
                  </button>
                )}
              </div>
              <QuestionFields
                value={item}
                onChange={(next) =>
                  setItems((old) => old.map((x, i) => (i === idx ? next : x)))
                }
                lang={lang}
              />
            </div>
          ))}
        </div>

        <div className="admin-modal-actions">
          <button
            type="button"
            className="admin-btn-outline"
            disabled={busy}
            onClick={onClose}
          >
            {pick(lang, "Hủy", "Отмена")}
          </button>
          <button type="submit" className="admin-btn-primary" disabled={busy}>
            {busy
              ? pick(lang, "Đang tạo…", "Создаём…")
              : pick(lang, "Tạo bài tập", "Создать тест")}
          </button>
        </div>
      </form>
    </div>
  );
}

export function CreateQuestionDialog({ onClose, onCreated, api, lang }) {
  const [draft, setDraft] = useState(emptyQuestionDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/questions", {
        action: "create",
        ...parseQuestionDraft(draft),
      });
      await onCreated();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-modal-backdrop" role="presentation">
      <form
        className="admin-modal-card is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-q-title"
        onSubmit={handleSubmit}
      >
        <div className="admin-dialog-top">
          <div>
            <span className="admin-eyebrow">
              {pick(lang, "NGÂN HÀNG CÂU HỎI", "БАНК ВОПРОСОВ")}
            </span>
            <h3 id="create-q-title">
              {pick(lang, "Thêm câu hỏi mới", "Новый вопрос")}
            </h3>
          </div>
          <button
            type="button"
            className="admin-btn-outline is-sm"
            onClick={onClose}
          >
            {pick(lang, "Đóng", "Закрыть")}
          </button>
        </div>

        <QuestionFields value={draft} onChange={setDraft} lang={lang} />

        {error && (
          <div className="admin-alert is-error" role="alert">
            {error}
          </div>
        )}

        <div className="admin-modal-actions">
          <button
            type="button"
            className="admin-btn-outline"
            disabled={busy}
            onClick={onClose}
          >
            {pick(lang, "Hủy", "Отмена")}
          </button>
          <button type="submit" className="admin-btn-primary" disabled={busy}>
            {busy
              ? pick(lang, "Đang lưu…", "Сохраняем…")
              : pick(lang, "Lưu câu hỏi", "Сохранить вопрос")}
          </button>
        </div>
      </form>
    </div>
  );
}

export function QuestionDetailDialog({ question, onClose, lang }) {
  return (
    <div className="admin-modal-backdrop" role="presentation">
      <div
        className="admin-modal-card is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="q-detail-title"
      >
        <div className="admin-dialog-top">
          <div>
            <span className="admin-eyebrow">
              {pick(lang, "CHI TIẾT CÂU HỎI", "ДЕТАЛИ ВОПРОСА")}
            </span>
            <h3 id="q-detail-title">
              {exerciseTypeLabel(question.type, lang) || question.type}
            </h3>
          </div>
          <button
            type="button"
            className="admin-btn-outline is-sm"
            onClick={onClose}
          >
            {pick(lang, "Đóng", "Закрыть")}
          </button>
        </div>

        <div className="admin-detail-banner">
          <div className="admin-detail-identity">
            <strong>{question.prompt}</strong>
            <span className="admin-detail-sub">
              <b>{exerciseTypeLabel(question.type, lang) || question.type}</b>
              <span>·</span>
              <span>
                {pick(
                  lang,
                  `Xuất hiện trong ${question.examCount || 0} bài tập`,
                  `В тестах: ${question.examCount || 0}`,
                )}
              </span>
            </span>
          </div>
          {!!question.levels?.length && (
            <div className="admin-role-tags">
              {question.levels.map((lvl) => (
                <span key={lvl} className="admin-chip">
                  {lvl}
                </span>
              ))}
            </div>
          )}
        </div>

        <dl className="admin-detail-grid">
          <div className="admin-detail-cell is-full">
            <span>{pick(lang, "Mã định danh (Hash)", "ID вопроса")}</span>
            <strong className="is-accent">{question.id}</strong>
          </div>
          {question.context && (
            <div className="admin-detail-cell is-full">
              <span>{pick(lang, "Ngữ cảnh / Đoạn đọc", "Контекст")}</span>
              <strong lang="ru">{question.context}</strong>
            </div>
          )}
          {!!question.options?.length && (
            <div className="admin-detail-cell is-full">
              <span>{pick(lang, "Phương án lựa chọn", "Варианты")}</span>
              <strong lang="ru">{question.options.join(" · ")}</strong>
            </div>
          )}
          <div className="admin-detail-cell is-full">
            <span>{pick(lang, "Đáp án / Bài mẫu", "Правильный ответ")}</span>
            <strong lang="ru" className="is-accent">
              {question.answer || "—"}
            </strong>
          </div>
          {question.hint && (
            <div className="admin-detail-cell">
              <span>{pick(lang, "Gợi ý", "Подсказка")}</span>
              <strong>{question.hint}</strong>
            </div>
          )}
          {question.explanation && (
            <div className="admin-detail-cell">
              <span>{pick(lang, "Giải thích", "Пояснение")}</span>
              <strong>{question.explanation}</strong>
            </div>
          )}
          {question.audioText && (
            <div className="admin-detail-cell is-full">
              <span>{pick(lang, "Kịch bản nghe", "Аудиотекст")}</span>
              <strong lang="ru">{question.audioText}</strong>
            </div>
          )}
        </dl>
      </div>
    </div>
  );
}
