"use client";

import { useEffect, useState } from "react";
import { QuestionMedia } from "@/components/exam/question-media";
import { formatDate } from "@/lib/client/constants";
import { isOpen } from "@/lib/shared/exercise-types";
import { exerciseTypeLabel, pick } from "@/lib/shared/i18n";

export function SubmissionGradeModal({
  api,
  classId,
  studentId,
  attemptId,
  canGrade,
  lang,
  onClose,
  onSaved,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reviewOnly, setReviewOnly] = useState(true);
  const [drafts, setDrafts] = useState({});
  const [teacherNote, setTeacherNote] = useState("");
  const [audioUrls, setAudioUrls] = useState({});
  const [loadingAudio, setLoadingAudio] = useState({});

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    api("/api/admin/classes", {
      action: "submission",
      classId,
      studentId,
      attemptId,
    })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setTeacherNote(res.attempt?.result?.teacherNote || "");
        const items = res.attempt?.result?.items || [];
        const initial = {};
        for (const item of items) {
          initial[item.id] = {
            score: Number.isFinite(item.score) ? String(item.score) : "",
            feedback: item.feedback || "",
          };
        }
        setDrafts(initial);
        const hasPending = items.some((item) => item.needsReview);
        setReviewOnly(hasPending);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, classId, studentId, attemptId]);

  async function loadRecording(questionId) {
    if (audioUrls[questionId] || loadingAudio[questionId]) return;
    setLoadingAudio((old) => ({ ...old, [questionId]: true }));
    try {
      const res = await api("/api/admin/classes", {
        action: "recording",
        classId,
        studentId,
        attemptId,
        questionId,
      });
      setAudioUrls((old) => ({
        ...old,
        [questionId]: `data:${res.mime};base64,${res.audio}`,
      }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingAudio((old) => ({ ...old, [questionId]: false }));
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!data) return;
    const questions = data.attempt?.exam?.questions || [];
    const items = data.attempt?.result?.items || [];
    const grades = [];
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const item = items.find((x) => x.id === (q.id ?? i)) || items[i];
      if (!item) continue;
      const draft = drafts[item.id];
      if (!draft || draft.score === "") continue;
      const num = Number(draft.score);
      if (!Number.isFinite(num) || num < 0 || num > 100) {
        setError(
          pick(
            lang,
            `Điểm câu ${i + 1} phải nằm trong khoảng 0–100.`,
            `Балл за вопрос ${i + 1} должен быть от 0 до 100.`,
          ),
        );
        return;
      }
      const changed =
        num !== item.score ||
        draft.feedback.trim() !== (item.feedback || "").trim() ||
        item.needsReview;
      if (changed) {
        grades.push({
          id: item.id,
          score: Math.round(num),
          feedback: draft.feedback.trim(),
        });
      }
    }
    if (!grades.length && !teacherNote.trim()) {
      setError(
        pick(
          lang,
          "Hãy nhập điểm hoặc nhận xét trước khi lưu.",
          "Введите балл или комментарий перед сохранением.",
        ),
      );
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await api("/api/admin/classes", {
        action: "grade-submission",
        classId,
        studentId,
        attemptId,
        grades,
        teacherNote: teacherNote.trim(),
      });
      await onSaved?.(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const questions = data?.attempt?.exam?.questions || [];
  const items = data?.attempt?.result?.items || [];
  const answers = data?.attempt?.answers || [];
  const recordings = data?.recordings || [];
  const visibleQuestions = questions
    .map((q, i) => ({
      q,
      i,
      item: items.find((x) => x.id === (q.id ?? i)) || items[i],
    }))
    .filter(({ q, item }) => !reviewOnly || item?.needsReview || isOpen(q));

  return (
    <div className="admin-modal-backdrop" role="presentation">
      <div
        className="admin-modal-card is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sub-grade-title"
      >
        <div className="admin-dialog-top">
          <div>
            <span className="admin-eyebrow">
              {pick(lang, "XEM & CHẤM BÀI HỌC VIÊN", "ПРОВЕРКА РАБОТЫ")}
            </span>
            <h3 id="sub-grade-title">
              {data?.student
                ? `${data.student.fullName || `@${data.student.username}`} · ${data.attempt?.exam?.title || ""}`
                : pick(lang, "Đang tải bài nộp…", "Загрузка работы…")}
            </h3>
          </div>
          <button
            type="button"
            className="admin-btn-outline is-sm"
            disabled={saving}
            onClick={onClose}
          >
            {pick(lang, "Đóng", "Закрыть")}
          </button>
        </div>

        {loading ? (
          <div className="admin-table-skeleton" aria-busy="true">
            {pick(lang, "Đang tải chi tiết bài làm…", "Загрузка…")}
          </div>
        ) : !data ? (
          <div className="admin-alert is-error" role="alert">
            {error || pick(lang, "Không tải được bài làm.", "Ошибка загрузки.")}
          </div>
        ) : (
          <form className="cls-detail-stack" onSubmit={handleSave}>
            <div className="admin-detail-banner">
              <div className="admin-detail-identity">
                <strong>
                  {pick(lang, "Điểm hiện tại:", "Текущий балл:")}{" "}
                  {data.attempt.result?.score ?? "—"}/100
                </strong>
                <span className="admin-detail-sub">
                  <span>
                    {data.attempt.completedAt
                      ? formatDate(data.attempt.completedAt, lang)
                      : "—"}
                  </span>
                  <span>·</span>
                  <span>
                    {data.attempt.result?.pendingReview || 0}{" "}
                    {pick(lang, "câu chờ chấm", "ожидают проверки")}
                  </span>
                </span>
              </div>
              <button
                type="button"
                className="admin-btn-outline is-sm"
                onClick={() => setReviewOnly((v) => !v)}
              >
                {reviewOnly
                  ? pick(
                      lang,
                      `Xem tất cả (${questions.length} câu)`,
                      `Все вопросы (${questions.length})`,
                    )
                  : pick(
                      lang,
                      "Chỉ câu tự luận / chờ chấm",
                      "Только открытые / на проверке",
                    )}
              </button>
            </div>

            {error && (
              <div className="admin-alert is-error" role="alert">
                {error}
              </div>
            )}

            <div className="grade-questions-list">
              {!visibleQuestions.length ? (
                <p className="admin-muted-note">
                  {pick(
                    lang,
                    "Không có câu tự luận nào chờ chấm trong bài này. Bấm “Xem tất cả” để xem từng câu trắc nghiệm.",
                    "Нет открытых заданий на проверке. Нажмите «Все вопросы».",
                  )}
                </p>
              ) : (
                visibleQuestions.map(({ q, i, item }) => {
                  const itemId = item?.id ?? i;
                  const draft = drafts[itemId] || { score: "", feedback: "" };
                  return (
                    <article
                      className="fb-history-item grade-item-card"
                      key={itemId}
                    >
                      <div className="fb-history-top">
                        <strong>
                          {pick(lang, `Câu ${i + 1}`, `Вопрос ${i + 1}`)} ·{" "}
                          {exerciseTypeLabel(q.type, lang)}
                        </strong>
                        <span
                          className={`admin-status-pill ${item?.needsReview ? "is-warning" : item?.score === 100 ? "is-success" : ""}`}
                        >
                          {item?.needsReview
                            ? pick(lang, "Chờ chấm", "На проверке")
                            : Number.isFinite(item?.score)
                              ? `${item.score}/100`
                              : "—"}
                        </span>
                      </div>
                      <p className="grade-prompt" lang="ru">
                        {q.prompt}
                      </p>
                      <QuestionMedia question={q} />
                      {recordings.includes(i) && (
                        <div className="grade-recording-box">
                          {audioUrls[i] ? (
                            <audio controls src={audioUrls[i]} />
                          ) : (
                            <button
                              type="button"
                              className="admin-btn-outline is-sm"
                              disabled={loadingAudio[i]}
                              onClick={() => loadRecording(i)}
                            >
                              {loadingAudio[i]
                                ? pick(lang, "Đang tải ghi âm…", "Загрузка…")
                                : pick(
                                    lang,
                                    "♪ Nghe bản ghi âm của học viên",
                                    "♪ Прослушать запись ученика",
                                  )}
                            </button>
                          )}
                        </div>
                      )}
                      <div className="answer-review bad">
                        <strong>
                          {pick(lang, "Học viên trả lời:", "Ответ ученика:")}
                        </strong>{" "}
                        <span lang="ru">
                          {answers[i] || pick(lang, "(Bỏ trống)", "(Пусто)")}
                        </span>
                      </div>
                      {item?.correction && (
                        <div className="answer-review good">
                          <strong>
                            {isOpen(q)
                              ? pick(lang, "Gợi ý / mẫu:", "Образец:")
                              : pick(lang, "Đáp án:", "Ответ:")}
                          </strong>{" "}
                          <span lang="ru">{item.correction}</span>
                        </div>
                      )}
                      {canGrade && (
                        <div className="grade-controls">
                          <label className="admin-field">
                            <span>
                              {pick(lang, "Điểm (0–100)", "Балл (0–100)")}
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={1}
                              value={draft.score}
                              onChange={(e) =>
                                setDrafts((old) => ({
                                  ...old,
                                  [itemId]: { ...draft, score: e.target.value },
                                }))
                              }
                            />
                          </label>
                          <label className="admin-field">
                            <span>
                              {pick(
                                lang,
                                "Nhận xét của giáo viên",
                                "Комментарий преподавателя",
                              )}
                            </span>
                            <textarea
                              rows={2}
                              maxLength={1000}
                              value={draft.feedback}
                              onChange={(e) =>
                                setDrafts((old) => ({
                                  ...old,
                                  [itemId]: {
                                    ...draft,
                                    feedback: e.target.value,
                                  },
                                }))
                              }
                            />
                          </label>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>

            {canGrade && (
              <>
                <label className="admin-field">
                  <span>
                    {pick(
                      lang,
                      "Lời nhắn tổng kết cho học viên",
                      "Общий отзыв ученику",
                    )}
                  </span>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={teacherNote}
                    onChange={(e) => setTeacherNote(e.target.value)}
                    placeholder={pick(
                      lang,
                      "Ghi nhận điểm mạnh và phần cần cải thiện…",
                      "Отметьте сильные стороны и что повторить…",
                    )}
                  />
                </label>
                <div className="admin-modal-actions">
                  <button
                    type="button"
                    className="admin-btn-outline"
                    disabled={saving}
                    onClick={onClose}
                  >
                    {pick(lang, "Hủy", "Отмена")}
                  </button>
                  <button
                    type="submit"
                    className="admin-btn-primary"
                    disabled={saving}
                  >
                    {saving
                      ? pick(lang, "Đang lưu điểm…", "Сохраняем…")
                      : pick(
                          lang,
                          "Lưu điểm & Gửi thông báo",
                          "Сохранить и уведомить",
                        )}
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
