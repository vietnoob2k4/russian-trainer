"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { apiGet } from "@/lib/client/api-client";
import { pick } from "@/lib/shared/i18n";
import { levels } from "@/lib/client/constants";
import { useSearchPanel } from "@/lib/client/use-search-panel";
import { foundIn } from "@/lib/shared/text-match";
import {
  AdminListBar,
  AdminSearchCard,
  AdminSearchToggleButton,
} from "@/components/admin/admin-list-chrome";

const NO_FILTER = { search: "", classId: "", level: "" };

export function AssignmentsScreen() {
  const { start, busy, lang } = useTrainer();
  const [tab, setTab] = useState("all");
  const panel = useSearchPanel(NO_FILTER);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const body = await apiGet("/api/assignments");
      setData(body);
    } catch (err) {
      setError(
        err.message ||
          pick(
            lang,
            "Không tải được bài tập được giao.",
            "Не удалось загрузить задания.",
          ),
      );
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const classes = data?.classes || [];
  const { search, classId, level } = panel.applied;
  const filtered = !!(search || classId || level);
  const allRows = (data?.assignments || []).filter(
    (item) =>
      (!classId || item.classId === classId) &&
      (!level || item.level === level) &&
      foundIn(
        [item.title, item.instructions, item.className, item.teacherName],
        search,
      ),
  );
  const completed = allRows.filter((item) => item.completed).length;
  const pending = allRows.length - completed;
  const summary = data?.summary || { total: 0, pending: 0, completed: 0 };
  const rows = allRows.filter((item) => {
    if (tab === "pending") return !item.completed;
    if (tab === "completed") return item.completed;
    return true;
  });

  return (
    <div className="admin-page-stack">
      <AdminListBar
        title={pick(lang, "Bài tập được giao", "Назначенные задания")}
        badge={`${summary.pending} ${pick(lang, "chưa hoàn thành", "ожидает")}`}
        lang={lang}
      >
        <span className="admin-muted-note">
          {classes.length} {pick(lang, "lớp tham gia", "классов")}
        </span>
        <AdminSearchToggleButton {...panel.toggle} lang={lang} />
      </AdminListBar>

      <AdminSearchCard {...panel.card} lang={lang}>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Từ khóa", "Поиск")}</span>
          <input
            type="search"
            maxLength={120}
            {...panel.field("search")}
            placeholder={pick(
              lang,
              "Tên bài, giáo viên, lời dặn…",
              "Название, учитель, указания…",
            )}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Lớp", "Класс")}</span>
          <select {...panel.field("classId")}>
            <option value="">{pick(lang, "-- Tất cả --", "-- Все --")}</option>
            {classes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Trình độ", "Уровень")}</span>
          <select {...panel.field("level")}>
            <option value="">{pick(lang, "-- Tất cả --", "-- Все --")}</option>
            {levels.map((level) => (
              <option key={level}>{level}</option>
            ))}
          </select>
        </label>
      </AdminSearchCard>

      {error && (
        <div className="admin-alert is-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="admin-btn-link"
            onClick={loadAssignments}
          >
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </div>
      )}

      <section className="admin-card admin-panel-card">
        <div className="admin-panel-top">
          <div className="admin-underline-tabs" role="tablist">
            {[
              ["all", "Tất cả", "Все", allRows.length],
              ["pending", "Chưa làm", "К выполнению", pending],
              ["completed", "Đã nộp bài", "Выполнено", completed],
            ].map(([id, vi, ru, count]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={`admin-underline-tab${tab === id ? " active" : ""}`}
                onClick={() => setTab(id)}
              >
                <span>{pick(lang, vi, ru)}</span>
                <span className="admin-tab-count">{count}</span>
              </button>
            ))}
          </div>
        </div>

        {loading && !data ? (
          <div className="admin-table-skeleton" aria-busy="true">
            {pick(
              lang,
              "Đang tải danh sách bài tập được giao…",
              "Загрузка заданий…",
            )}
          </div>
        ) : !rows.length ? (
          <div className="admin-empty-mini">
            <p>
              {filtered
                ? pick(
                    lang,
                    "Không có bài tập nào khớp bộ lọc.",
                    "Нет заданий по заданному фильтру.",
                  )
                : tab === "pending" && summary.total > 0
                  ? pick(
                      lang,
                      "Bạn đã hoàn thành toàn bộ bài tập được giao!",
                      "Все назначенные задания выполнены!",
                    )
                  : pick(
                      lang,
                      "Hiện chưa có bài tập nào được giao từ giáo viên.",
                      "Преподаватели ещё не выдали заданий.",
                    )}
            </p>
          </div>
        ) : (
          <div className="fb-history-list">
            {rows.map((item) => (
              <article className="fb-history-item" key={item.id}>
                <div className="fb-history-top">
                  <div className="fb-history-badges">
                    <span className="admin-chip">{item.className}</span>
                    <span className="admin-chip">{item.level}</span>
                    <span className="admin-muted-note">
                      {item.questionCount} {pick(lang, "câu", "вопр.")}
                    </span>
                    {item.dueAt && (
                      <span className="admin-muted-note">
                        {pick(lang, "Hạn:", "Срок:")} {item.dueAt}
                      </span>
                    )}
                    {item.timeLimitMinutes > 0 && (
                      <span className="admin-muted-note">
                        ◷ {item.timeLimitMinutes} {pick(lang, "phút", "мин")}
                      </span>
                    )}
                    {item.maxAttempts > 0 && (
                      <span className="admin-muted-note">
                        {pick(
                          lang,
                          `Lượt: ${item.attemptCount || 0}/${item.maxAttempts}`,
                          `Попытки: ${item.attemptCount || 0}/${item.maxAttempts}`,
                        )}
                      </span>
                    )}
                  </div>
                  <span
                    className={`admin-status-pill ${item.pendingReview > 0 ? "is-warning" : item.completed ? "is-success" : "is-warning"}`}
                  >
                    {item.pendingReview > 0
                      ? pick(
                          lang,
                          `Chờ GV chấm (${item.pendingReview})`,
                          `На проверке (${item.pendingReview})`,
                        )
                      : item.completed
                        ? `${item.gradedByTeacher ? pick(lang, "GV đã chấm", "Проверено") : pick(lang, "Đã nộp", "Сдано")} · ${item.bestScore ?? 0}%`
                        : pick(lang, "Chưa làm", "Не выполнено")}
                  </span>
                </div>

                <h3 className="fb-item-title">{item.title}</h3>
                {item.instructions && (
                  <p className="fb-item-msg">{item.instructions}</p>
                )}
                {item.teacherNote && (
                  <p className="teacher-note-box">
                    <strong>
                      {pick(lang, "Nhận xét giáo viên:", "Отзыв учителя:")}
                    </strong>{" "}
                    {item.teacherNote}
                  </p>
                )}

                <div className="cls-assign-footer">
                  <span className="admin-muted-note">
                    {pick(lang, "Giáo viên:", "Преподаватель:")}{" "}
                    {item.teacherName || "Russo"}
                  </span>
                  <div className="cls-row-actions">
                    {item.attemptId && (
                      <Link
                        className="secondary"
                        href={`/history/${encodeURIComponent(item.attemptId)}`}
                      >
                        {pick(lang, "Xem bài nộp", "Открыть попытку")}
                      </Link>
                    )}
                    <button
                      type="button"
                      className="admin-btn-primary is-sm"
                      disabled={busy || item.limitReached}
                      onClick={() =>
                        start({
                          examId: item.examId,
                          ...(item.timeLimitMinutes > 0
                            ? {
                                sessionMode: "exam",
                                timeLimitMinutes: item.timeLimitMinutes,
                              }
                            : {}),
                        })
                      }
                    >
                      {item.limitReached
                        ? pick(lang, "Đã hết lượt làm", "Попытки исчерпаны")
                        : item.completed
                          ? pick(lang, "Làm lại bài →", "Пройти снова →")
                          : pick(lang, "Làm bài ngay →", "Начать задание →")}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {data?.leaderboards?.some((lb) => lb.rows.length > 0) && (
        <section className="admin-card admin-panel-card">
          <h3>
            {pick(
              lang,
              "🏆 Bảng xếp hạng tuần của lớp",
              "🏆 Недельный рейтинг класса",
            )}
          </h3>
          {data.leaderboards
            .filter((lb) => lb.rows.length > 0)
            .map((lb) => (
              <div className="cls-report-card" key={lb.classId}>
                <strong>{lb.className}</strong>
                <ol className="cls-leaderboard-list">
                  {lb.rows.map((row, idx) => (
                    <li
                      key={row.studentId}
                      className={row.isMe ? "is-me" : undefined}
                    >
                      <span>
                        <strong>#{idx + 1}</strong> {row.name}
                        {row.isMe ? pick(lang, " (Bạn)", " (Вы)") : ""}
                      </span>
                      <span className="tiny">
                        {row.attempts} {pick(lang, "bài/7 ngày", "за 7 дн.")} ·{" "}
                        {row.avgScore ?? "—"}/100
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
        </section>
      )}
    </div>
  );
}
