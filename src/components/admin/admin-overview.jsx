"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { UserAvatarBadge } from "@/components/layout/user-menu";
import { roleName } from "@/lib/shared/permissions";
import { formatDate } from "@/lib/client/constants";
import { pick } from "@/lib/shared/i18n";
import { fold as foldText } from "@/lib/shared/text-match";
import { UserStatusBadge } from "./admin-status-badge";
import { AdminSearchCard, AdminSearchToggleButton } from "./admin-list-chrome";
import { AdminTableFrame } from "./admin-table-frame";
import {
  ActivityGroupChart,
  BlogAndFeedbackChart,
  CefrBarChart,
  GrowthChart,
  QuestionSkillChart,
  ScoreDistributionChart,
  StatusDonut,
  UserRoleChart,
} from "./overview-charts";

export { StatusDonut };

export function AdminOverviewScreen() {
  const router = useRouter();
  const { api, user, lang, busy, can } = useTrainer();
  const [range, setRange] = useState("month");
  const [viewMode, setViewMode] = useState("ALL");
  const [showSearch, setShowSearch] = useState(false);
  const [quickFilter, setQuickFilter] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [approveTarget, setApproveTarget] = useState(null);

  const loadOverview = useCallback(
    async (selectedRange = range) => {
      setLoading(true);
      setLoadError("");
      try {
        const res = await api("/api/admin/overview", {
          action: "list",
          range: selectedRange,
          timezone: "Asia/Ho_Chi_Minh",
        });
        setData(res);
      } catch (err) {
        setLoadError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [api, range],
  );

  useEffect(() => {
    if (can("OVERVIEW_VIEW")) loadOverview(range);
    else setLoading(false);
  }, [can, loadOverview, range]);

  async function handleExport() {
    setExporting(true);
    setActionError("");
    try {
      const res = await api("/api/admin/overview", {
        action: "export",
        range,
        timezone: "Asia/Ho_Chi_Minh",
      });
      const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename || "russo-admin-report.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setExporting(false);
    }
  }

  async function confirmApprove() {
    if (!approveTarget) return;
    setSubmitting(true);
    setActionError("");
    setActionMessage("");
    try {
      await api("/api/admin/blog", {
        action: "approve",
        id: approveTarget.slug,
        expectedVersion: approveTarget.version,
      });
      setActionMessage(
        pick(
          lang,
          `Đã duyệt và xuất bản "${approveTarget.titleVi}".`,
          `Статья «${approveTarget.titleRu || approveTarget.titleVi}» опубликована.`,
        ),
      );
      setApproveTarget(null);
      window.dispatchEvent(new CustomEvent("russo-admin-pending-refresh"));
      await loadOverview(range);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmReject(e) {
    e.preventDefault();
    if (!rejectTarget) return;
    const clean = rejectReason.trim();
    if (clean.length < 10) {
      setActionError(
        pick(
          lang,
          "Lý do từ chối cần tối thiểu 10 ký tự.",
          "Причина отклонения должна содержать минимум 10 символов.",
        ),
      );
      return;
    }
    setSubmitting(true);
    setActionError("");
    setActionMessage("");
    try {
      await api("/api/admin/blog", {
        action: "reject",
        id: rejectTarget.slug,
        expectedVersion: rejectTarget.version,
        reason: clean,
      });
      setActionMessage(
        pick(
          lang,
          `Đã từ chối bài viết "${rejectTarget.titleVi}".`,
          `Статья «${rejectTarget.titleRu || rejectTarget.titleVi}» отклонена.`,
        ),
      );
      setRejectTarget(null);
      setRejectReason("");
      window.dispatchEvent(new CustomEvent("russo-admin-pending-refresh"));
      await loadOverview(range);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const filteredUsers = useMemo(() => {
    const list = data?.recentUsers || [];
    const q = foldText(quickFilter);
    if (!q) return list;
    return list.filter((u) =>
      foldText(
        [u.fullName, u.username, u.email].filter(Boolean).join(" "),
      ).includes(q),
    );
  }, [data?.recentUsers, quickFilter]);

  const filteredPending = useMemo(() => {
    const list = data?.pendingPreview || [];
    const q = foldText(quickFilter);
    if (!q) return list;
    return list.filter((p) =>
      foldText(
        [p.titleVi, p.titleRu, p.authorName, p.categoryLabel]
          .filter(Boolean)
          .join(" "),
      ).includes(q),
    );
  }, [data?.pendingPreview, quickFilter]);

  if (!can("OVERVIEW_VIEW")) {
    return (
      <section className="admin-card admin-empty-state">
        <h1>{pick(lang, "Không có quyền xem thống kê", "Нет доступа")}</h1>
      </section>
    );
  }

  const kpis = data?.kpis;
  const bd = data?.postStatusBreakdown || {};
  const rangeLabel =
    range === "7d"
      ? pick(lang, "7 ngày gần nhất", "Последние 7 дней")
      : range === "30d"
        ? pick(lang, "30 ngày gần nhất", "Последние 30 дней")
        : pick(lang, "Tháng này", "Этот месяц");

  return (
    <div className="admin-page-stack">
      <section className="admin-banner-head">
        <div className="admin-banner-row">
          <div className="admin-banner-left">
            <div className="admin-banner-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
              </svg>
            </div>
            <div>
              <div className="admin-banner-title-line">
                <h1>
                  {pick(lang, "Tổng quan quản trị", "Статистика и обзор")}
                </h1>
                <span className="admin-banner-pill">
                  {pick(lang, "THỐNG KÊ HỆ THỐNG", "СИСТЕМНАЯ СВОДКА")}
                </span>
              </div>
              <p className="admin-banner-sub">
                {pick(
                  lang,
                  "Theo dõi tăng trưởng người dùng, hoạt động tài khoản và kiểm duyệt nội dung.",
                  "Рост пользователей, активность и модерация публикаций в одном окне.",
                )}
              </p>
            </div>
          </div>

          <div className="admin-header-controls">
            <div
              className="admin-segmented"
              role="group"
              aria-label={pick(lang, "Chế độ hiển thị", "Режим просмотра")}
            >
              {[
                ["ALL", "Tổng hợp", "Всё"],
                ["CHARTS", "Biểu đồ", "Графики"],
                ["TABLES", "Bảng", "Таблицы"],
              ].map(([id, vi, ru]) => (
                <button
                  key={id}
                  type="button"
                  className={viewMode === id ? "active" : ""}
                  onClick={() => setViewMode(id)}
                >
                  {pick(lang, vi, ru)}
                </button>
              ))}
            </div>
            <label className="admin-select-pill">
              <span className="admin-sr-only">
                {pick(lang, "Chọn khoảng thời gian", "Выбор периода")}
              </span>
              <select
                value={range}
                disabled={loading}
                onChange={(e) => setRange(e.target.value)}
              >
                <option value="month">
                  {pick(lang, "Tháng này", "Этот месяц")}
                </option>
                <option value="7d">{pick(lang, "7 ngày qua", "7 дней")}</option>
                <option value="30d">
                  {pick(lang, "30 ngày qua", "30 дней")}
                </option>
              </select>
            </label>
            <button
              type="button"
              className="admin-btn-outline"
              disabled={loading || exporting || busy}
              onClick={handleExport}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <span>
                {exporting
                  ? pick(lang, "Đang xuất…", "Экспорт…")
                  : pick(lang, "Xuất báo cáo", "Экспорт CSV")}
              </span>
            </button>
          </div>
        </div>

        <div className="admin-quick-links">
          {can("USER_VIEW") && (
            <Link href="/admin/users" className="admin-quick-pill">
              {pick(lang, "Quản lý người dùng →", "Пользователи →")}
            </Link>
          )}
          {can("USER_ACTIVITY") && (
            <Link href="/admin/activity" className="admin-quick-pill">
              {pick(lang, "Nhật ký sử dụng →", "Журнал использования →")}
            </Link>
          )}
          {can("CLASS_VIEW") && (
            <Link href="/admin/classes" className="admin-quick-pill">
              {pick(lang, "Lớp học & Giao bài →", "Классы и задания →")}
            </Link>
          )}
          {can("EXAM_VIEW") && (
            <Link href="/admin/exercises" className="admin-quick-pill">
              {pick(lang, "Quản lý bài tập →", "Задания и тесты →")}
            </Link>
          )}
          {can("BLOG_VIEW") && (
            <Link href="/admin/posts" className="admin-quick-pill">
              {pick(lang, "Quản lý bài viết →", "Статьи и модерация →")}
            </Link>
          )}
          {can("FEEDBACK_VIEW") && (
            <Link href="/admin/feedback" className="admin-quick-pill">
              {pick(lang, "Góp ý bạn đọc →", "Отзывы читателей →")}
            </Link>
          )}
          {can("EXAM_GENERATE") && (
            <Link href="/practice" className="admin-quick-pill">
              {pick(lang, "Tạo đề & Luyện tập →", "Создать тест →")}
            </Link>
          )}
          {can("CHAT_USE") && (
            <Link href="/messages" className="admin-quick-pill">
              {pick(lang, "Tin nhắn trực tuyến →", "Сообщения →")}
            </Link>
          )}
          {!user?.isAdmin && (
            <Link href="/feedback" className="admin-quick-pill">
              {pick(lang, "Góp ý & Phản ánh →", "Отзывы и обращения →")}
            </Link>
          )}
          <Link href="/" className="admin-quick-pill">
            {pick(lang, "Blog tiếng Nga ↗", "Блог о русском ↗")}
          </Link>
          <AdminSearchToggleButton
            open={showSearch}
            onToggle={() => setShowSearch((v) => !v)}
            activeCount={quickFilter.trim() ? 1 : 0}
            lang={lang}
          />
        </div>
      </section>

      <AdminSearchCard
        open={showSearch}
        lang={lang}
        onReset={() => setQuickFilter("")}
      >
        <label className="admin-horiz-field">
          <span>{pick(lang, "Từ khóa", "Поиск")}</span>
          <input
            type="search"
            value={quickFilter}
            onChange={(e) => setQuickFilter(e.target.value)}
            placeholder={pick(
              lang,
              "Tìm trong bảng tài khoản mới và bài chờ duyệt…",
              "Поиск по новым аккаунтам и статьям на проверке…",
            )}
          />
        </label>
      </AdminSearchCard>

      {actionMessage && (
        <div className="admin-alert is-success" role="status">
          {actionMessage}
        </div>
      )}
      {(actionError || loadError) && (
        <div className="admin-alert is-error" role="alert">
          <span>{actionError || loadError}</span>
          {loadError && (
            <button
              type="button"
              className="admin-btn-link"
              onClick={() => loadOverview(range)}
            >
              {pick(lang, "Thử lại", "Повторить")}
            </button>
          )}
        </div>
      )}

      {loading && !data ? (
        <div className="admin-kpi-grid" aria-busy="true">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="admin-card admin-kpi-card is-skeleton" />
          ))}
        </div>
      ) : (
        data && (
          <>
            <section className="admin-kpi-grid" aria-label="KPI">
              <article
                className="admin-kpi-gradient is-crimson"
                role="link"
                tabIndex={0}
                onClick={() => router.push("/admin/users")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push("/admin/users");
                  }
                }}
              >
                <span className="admin-kpi-watermark" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </span>
                <div className="admin-kpi-glass-icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </div>
                <div className="admin-kpi-grad-body">
                  <span className="admin-kpi-grad-label">
                    {pick(lang, "Tổng người dùng", "Всего пользователей")}
                  </span>
                  <strong className="admin-kpi-grad-value">
                    {kpis.totalUsers}
                  </strong>
                  <div className="admin-kpi-grad-foot">
                    <span>
                      {kpis.growthPct === null
                        ? pick(
                            lang,
                            `Mới trong kỳ: +${kpis.newUsersInRange}`,
                            `Новых за период: +${kpis.newUsersInRange}`,
                          )
                        : pick(
                            lang,
                            `${kpis.growthPct >= 0 ? "+" : ""}${kpis.growthPct}% so với kỳ trước`,
                            `${kpis.growthPct >= 0 ? "+" : ""}${kpis.growthPct}% к прошлому периоду`,
                          )}
                    </span>
                  </div>
                </div>
              </article>

              <article
                className="admin-kpi-gradient is-green"
                role="link"
                tabIndex={0}
                onClick={() => router.push("/admin/users")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push("/admin/users");
                  }
                }}
              >
                <span className="admin-kpi-watermark" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                </span>
                <div className="admin-kpi-glass-icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <rect x="3" y="4" width="18" height="18" rx="2" />
                    <line x1="16" y1="2" x2="16" y2="6" />
                    <line x1="8" y1="2" x2="8" y2="6" />
                    <line x1="3" y1="10" x2="21" y2="10" />
                  </svg>
                </div>
                <div className="admin-kpi-grad-body">
                  <span className="admin-kpi-grad-label">
                    {pick(
                      lang,
                      "Đang hoạt động (30 ngày)",
                      "Активные (30 дн.)",
                    )}
                  </span>
                  <strong className="admin-kpi-grad-value">
                    {kpis.activeUsers30d}
                  </strong>
                  <div className="admin-kpi-grad-foot">
                    <span>
                      {pick(
                        lang,
                        `Đã ghi nhận hoạt động: ${kpis.trackedActiveCount}`,
                        `Зафиксировано: ${kpis.trackedActiveCount}`,
                      )}
                    </span>
                  </div>
                </div>
              </article>

              <article
                className="admin-kpi-gradient is-amber"
                role="link"
                tabIndex={0}
                onClick={() => router.push("/admin/posts")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push("/admin/posts");
                  }
                }}
              >
                <span className="admin-kpi-watermark" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                </span>
                <div className="admin-kpi-glass-icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                </div>
                <div className="admin-kpi-grad-body">
                  <span className="admin-kpi-grad-label">
                    {pick(lang, "Bài viết chờ duyệt", "На проверке")}
                  </span>
                  <strong className="admin-kpi-grad-value">
                    {kpis.pendingPosts}
                  </strong>
                  <div className="admin-kpi-grad-foot">
                    <span>
                      {kpis.pendingPosts > 0
                        ? pick(
                            lang,
                            "Hiện tại · Nhấn để xem xét →",
                            "Сейчас · Перейти к проверке →",
                          )
                        : pick(
                            lang,
                            "Hiện tại · Đã duyệt hết",
                            "Очередь пуста",
                          )}
                    </span>
                  </div>
                </div>
              </article>

              <article
                className="admin-kpi-gradient is-blue"
                role="link"
                tabIndex={0}
                onClick={() => router.push("/admin/posts")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push("/admin/posts");
                  }
                }}
              >
                <span className="admin-kpi-watermark" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="9 12 11.5 14.5 16 9.5" />
                  </svg>
                </span>
                <div className="admin-kpi-glass-icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="9 12 11.5 14.5 16 9.5" />
                  </svg>
                </div>
                <div className="admin-kpi-grad-body">
                  <span className="admin-kpi-grad-label">
                    {pick(lang, "Bài đã xuất bản", "Опубликовано")}
                  </span>
                  <strong className="admin-kpi-grad-value">
                    {kpis.publishedPosts}
                  </strong>
                  <div className="admin-kpi-grad-foot">
                    <span>
                      {pick(
                        lang,
                        `Trong kỳ: +${kpis.publishedInRange} · Ẩn/Nháp: ${(bd.hidden || 0) + (bd.draft || 0)}`,
                        `За период: +${kpis.publishedInRange} · Скрыто: ${(bd.hidden || 0) + (bd.draft || 0)}`,
                      )}
                    </span>
                  </div>
                </div>
              </article>
            </section>

            <section
              className="admin-pulse-strip"
              aria-label={pick(lang, "Chỉ số hệ thống", "Сводка системы")}
            >
              <Link
                href={can("EXAM_VIEW") ? "/admin/exercises" : "/admin"}
                className="admin-card admin-pulse-item"
              >
                <span className="admin-pulse-icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                  </svg>
                </span>
                <div>
                  <small>{pick(lang, "Đề & Câu hỏi", "Тесты и вопросы")}</small>
                  <strong>
                    {pick(
                      lang,
                      `${data.examCount || 0} đề · ${data.questionCount || 0} câu`,
                      `${data.examCount || 0} тест. · ${data.questionCount || 0} вопр.`,
                    )}
                  </strong>
                </div>
              </Link>

              <Link
                href={can("EXAM_VIEW") ? "/admin/exercises" : "/admin"}
                className="admin-card admin-pulse-item"
              >
                <span className="admin-pulse-icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                    <polyline points="22 4 12 14.01 9 11.01" />
                  </svg>
                </span>
                <div>
                  <small>
                    {pick(lang, "Bài nộp & Điểm TB", "Попытки и ср. балл")}
                  </small>
                  <strong>
                    {pick(
                      lang,
                      `${data.attemptCount || 0} lượt · ${kpis.averageScore !== null && kpis.averageScore !== undefined ? `${kpis.averageScore}/100` : "—"}`,
                      `${data.attemptCount || 0} поп. · ${kpis.averageScore !== null && kpis.averageScore !== undefined ? `${kpis.averageScore}/100` : "—"}`,
                    )}
                  </strong>
                </div>
              </Link>

              <Link
                href={can("CLASS_VIEW") ? "/admin/classes" : "/admin"}
                className="admin-card admin-pulse-item"
              >
                <span className="admin-pulse-icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </span>
                <div>
                  <small>
                    {pick(lang, "Lớp học & Giao bài", "Классы и задания")}
                  </small>
                  <strong>
                    {pick(
                      lang,
                      `${kpis.classCount || 0} lớp · ${kpis.assignmentCount || 0} bài giao`,
                      `${kpis.classCount || 0} кл. · ${kpis.assignmentCount || 0} зад.`,
                    )}
                  </strong>
                </div>
              </Link>

              <Link
                href={can("FEEDBACK_VIEW") ? "/admin/feedback" : "/admin"}
                className="admin-card admin-pulse-item"
              >
                <span className="admin-pulse-icon" aria-hidden="true">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                </span>
                <div>
                  <small>
                    {pick(lang, "Góp ý & Hoạt động", "Отзывы и события")}
                  </small>
                  <strong>
                    {pick(
                      lang,
                      `${data.feedbackCount || 0} góp ý mới · ${kpis.totalActivityInRange || 0} sự kiện`,
                      `${data.feedbackCount || 0} нов. · ${kpis.totalActivityInRange || 0} соб.`,
                    )}
                  </strong>
                </div>
              </Link>
            </section>

            {viewMode !== "TABLES" && (
              <>
                <section className="admin-charts-grid">
                  <article className="admin-card admin-colored-card">
                    <div className="admin-colored-head is-green">
                      <div className="admin-colored-head-left">
                        <span className="admin-colored-icon" aria-hidden="true">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                            <polyline points="17 6 23 6 23 12" />
                          </svg>
                        </span>
                        <div>
                          <h2>
                            {pick(
                              lang,
                              "Tăng trưởng & Nộp bài theo ngày",
                              "Рост аккаунтов и тесты по дням",
                            )}
                          </h2>
                          <small>
                            {data.fromDate} → {data.toDate} ({data.timezone})
                          </small>
                        </div>
                      </div>
                      <span className="admin-colored-pill">{rangeLabel}</span>
                    </div>
                    <div className="admin-colored-body">
                      <GrowthChart series={data.growthSeries} lang={lang} />
                    </div>
                  </article>

                  <article className="admin-card admin-colored-card">
                    <div className="admin-colored-head is-crimson">
                      <div className="admin-colored-head-left">
                        <span className="admin-colored-icon" aria-hidden="true">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M21.21 15.89A10 10 0 1 1 8 2.83" />
                            <path d="M22 12A10 10 0 0 0 12 2v10z" />
                          </svg>
                        </span>
                        <div>
                          <h2>
                            {pick(lang, "Trạng thái bài viết", "Статус статей")}
                          </h2>
                          <small>
                            {pick(
                              lang,
                              "Ảnh chụp hiện tại",
                              "Текущее состояние",
                            )}
                          </small>
                        </div>
                      </div>
                      <Link href="/admin/posts" className="admin-colored-link">
                        {pick(lang, "Chi tiết →", "Подробнее →")}
                      </Link>
                    </div>
                    <div className="admin-colored-body">
                      <StatusDonut
                        breakdown={data.postStatusBreakdown}
                        lang={lang}
                      />
                    </div>
                  </article>
                </section>

                <section className="admin-charts-grid-even">
                  <article className="admin-card admin-colored-card">
                    <div className="admin-colored-head is-indigo">
                      <div className="admin-colored-head-left">
                        <span className="admin-colored-icon" aria-hidden="true">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
                          </svg>
                        </span>
                        <div>
                          <h2>
                            {pick(
                              lang,
                              "Đề thi & Lượt làm bài theo CEFR",
                              "Тесты и попытки по уровням CEFR",
                            )}
                          </h2>
                          <small>
                            {pick(
                              lang,
                              "Phân bổ trình độ A1–C2 và điểm trung bình",
                              "Распределение A1–C2 и средний балл",
                            )}
                          </small>
                        </div>
                      </div>
                      {can("EXAM_VIEW") && (
                        <Link
                          href="/admin/exercises"
                          className="admin-colored-link"
                        >
                          {pick(lang, "Bài tập →", "Тесты →")}
                        </Link>
                      )}
                    </div>
                    <div className="admin-colored-body">
                      <CefrBarChart
                        breakdown={data.cefrBreakdown || []}
                        lang={lang}
                      />
                    </div>
                  </article>

                  <article className="admin-card admin-colored-card">
                    <div className="admin-colored-head is-amber">
                      <div className="admin-colored-head-left">
                        <span className="admin-colored-icon" aria-hidden="true">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                          </svg>
                        </span>
                        <div>
                          <h2>
                            {pick(
                              lang,
                              "Phổ điểm bài làm & Hình thức",
                              "Распределение баллов и режимы",
                            )}
                          </h2>
                          <small>
                            {pick(
                              lang,
                              "Toàn bộ bài đã nộp trên hệ thống",
                              "Все сданные попытки в системе",
                            )}
                          </small>
                        </div>
                      </div>
                      <span className="admin-colored-pill">
                        {data.attemptCount || 0} {pick(lang, "bài", "поп.")}
                      </span>
                    </div>
                    <div className="admin-colored-body">
                      <ScoreDistributionChart
                        distribution={data.scoreDistribution}
                        lang={lang}
                      />
                    </div>
                  </article>
                </section>

                <section className="admin-charts-grid-even">
                  <article className="admin-card admin-colored-card">
                    <div className="admin-colored-head is-crimson">
                      <div className="admin-colored-head-left">
                        <span className="admin-colored-icon" aria-hidden="true">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                          </svg>
                        </span>
                        <div>
                          <h2>
                            {pick(
                              lang,
                              "Hoạt động hệ thống theo nhóm",
                              "Активность системы по группам",
                            )}
                          </h2>
                          <small>
                            {data.fromDate} → {data.toDate}
                          </small>
                        </div>
                      </div>
                      {can("USER_ACTIVITY") ? (
                        <Link
                          href="/admin/activity"
                          className="admin-colored-link"
                        >
                          {pick(lang, "Nhật ký →", "Журнал →")}
                        </Link>
                      ) : (
                        <span className="admin-colored-pill">{rangeLabel}</span>
                      )}
                    </div>
                    <div className="admin-colored-body">
                      <ActivityGroupChart
                        breakdown={data.activityBreakdown}
                        lang={lang}
                      />
                    </div>
                  </article>

                  <article className="admin-card admin-colored-card">
                    <div className="admin-colored-head is-green">
                      <div className="admin-colored-head-left">
                        <span className="admin-colored-icon" aria-hidden="true">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M4 6h16M4 12h12M4 18h8" />
                          </svg>
                        </span>
                        <div>
                          <h2>
                            {pick(
                              lang,
                              "Ngân hàng câu hỏi theo kỹ năng",
                              "Банк вопросов по навыкам",
                            )}
                          </h2>
                          <small>
                            {pick(
                              lang,
                              `Tổng ${data.questionCount || 0} câu hỏi dùng chung`,
                              `Всего ${data.questionCount || 0} общих вопросов`,
                            )}
                          </small>
                        </div>
                      </div>
                      {can("QUESTION_VIEW") && (
                        <Link
                          href="/admin/exercises?tab=questions"
                          className="admin-colored-link"
                        >
                          {pick(lang, "Ngân hàng →", "Банк →")}
                        </Link>
                      )}
                    </div>
                    <div className="admin-colored-body">
                      <QuestionSkillChart
                        skills={data.questionSkillBreakdown || []}
                        examsByOrigin={data.examsByOrigin}
                        totals={{
                          classCount: kpis.classCount,
                          assignmentCount: kpis.assignmentCount,
                        }}
                        lang={lang}
                      />
                    </div>
                  </article>
                </section>

                <section className="admin-charts-grid-even">
                  <article className="admin-card admin-colored-card">
                    <div className="admin-colored-head is-amber">
                      <div className="admin-colored-head-left">
                        <span className="admin-colored-icon" aria-hidden="true">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                          </svg>
                        </span>
                        <div>
                          <h2>
                            {pick(
                              lang,
                              "Cơ cấu tài khoản & Vai trò",
                              "Аккаунты по ролям и статусам",
                            )}
                          </h2>
                          <small>
                            {pick(
                              lang,
                              "Phân quyền và trạng thái bảo mật",
                              "Роли и состояние доступа",
                            )}
                          </small>
                        </div>
                      </div>
                      {can("USER_VIEW") && (
                        <Link
                          href="/admin/users"
                          className="admin-colored-link"
                        >
                          {pick(lang, "Người dùng →", "Пользователи →")}
                        </Link>
                      )}
                    </div>
                    <div className="admin-colored-body">
                      <UserRoleChart
                        breakdown={data.userBreakdown}
                        lang={lang}
                      />
                    </div>
                  </article>

                  <article className="admin-card admin-colored-card">
                    <div className="admin-colored-head is-indigo">
                      <div className="admin-colored-head-left">
                        <span className="admin-colored-icon" aria-hidden="true">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                            <path d="M8 13h8M8 17h5" />
                          </svg>
                        </span>
                        <div>
                          <h2>
                            {pick(
                              lang,
                              "Chuyên mục Blog & Góp ý bạn đọc",
                              "Рубрики блога и отзывы",
                            )}
                          </h2>
                          <small>
                            {pick(
                              lang,
                              "Nội dung chia sẻ và phản hồi người dùng",
                              "Контент блога и обращения читателей",
                            )}
                          </small>
                        </div>
                      </div>
                      {can("FEEDBACK_VIEW") && (
                        <Link
                          href="/admin/feedback"
                          className="admin-colored-link"
                        >
                          {pick(lang, "Góp ý →", "Отзывы →")}
                        </Link>
                      )}
                    </div>
                    <div className="admin-colored-body">
                      <BlogAndFeedbackChart
                        categories={data.blogCategoryBreakdown}
                        feedback={data.feedbackBreakdown}
                        lang={lang}
                      />
                    </div>
                  </article>
                </section>
              </>
            )}

            {viewMode !== "CHARTS" && (
              <section className="admin-bottom-grid">
                <article className="admin-card admin-colored-card">
                  <div className="admin-colored-head is-indigo">
                    <div className="admin-colored-head-left">
                      <span className="admin-colored-icon" aria-hidden="true">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                          <circle cx="9" cy="7" r="4" />
                        </svg>
                      </span>
                      <div>
                        <h2>
                          {pick(lang, "Người dùng mới", "Новые пользователи")}
                        </h2>
                      </div>
                    </div>
                    <Link href="/admin/users" className="admin-colored-link">
                      {pick(lang, "Xem tất cả →", "Все →")}
                    </Link>
                  </div>

                  <div className="admin-colored-body">
                    {!filteredUsers.length ? (
                      <p className="admin-muted-note">
                        {quickFilter
                          ? pick(
                              lang,
                              "Không có người dùng khớp từ khóa.",
                              "Совпадений нет.",
                            )
                          : pick(
                              lang,
                              "Chưa có người dùng nào.",
                              "Пользователей нет.",
                            )}
                      </p>
                    ) : (
                      <AdminTableFrame>
                        <table className="admin-table">
                          <thead>
                            <tr>
                              <th>
                                {pick(lang, "Người dùng", "Пользователь")}
                              </th>
                              <th>{pick(lang, "Vai trò", "Роль")}</th>
                              <th>{pick(lang, "Trạng thái", "Статус")}</th>
                              <th>{pick(lang, "Tham gia", "Дата")}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredUsers.map((u) => (
                              <tr key={u.id}>
                                <td>
                                  <div className="admin-user-cell">
                                    <UserAvatarBadge
                                      profile={u}
                                      user={u}
                                      size="sm"
                                    />
                                    <div>
                                      <strong>
                                        {u.fullName || u.username}
                                      </strong>
                                      <small>
                                        {u.email ? u.email : `@${u.username}`}
                                      </small>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  {(u.roles || [])
                                    .map((r) => roleName(r, lang))
                                    .join(", ")}
                                </td>
                                <td>
                                  <UserStatusBadge user={u} lang={lang} />
                                </td>
                                <td className="admin-nowrap">
                                  {formatDate(u.createdAt, lang)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </AdminTableFrame>
                    )}
                  </div>
                </article>

                <article className="admin-card admin-colored-card">
                  <div className="admin-colored-head is-amber">
                    <div className="admin-colored-head-left">
                      <span className="admin-colored-icon" aria-hidden="true">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                        </svg>
                      </span>
                      <div>
                        <h2>
                          {pick(
                            lang,
                            `Bài viết chờ duyệt (${data.kpis.pendingPosts})`,
                            `На проверке (${data.kpis.pendingPosts})`,
                          )}
                        </h2>
                      </div>
                    </div>
                    <Link href="/admin/posts" className="admin-colored-link">
                      {pick(lang, "Xem tất cả →", "Все →")}
                    </Link>
                  </div>

                  <div className="admin-colored-body">
                    {!filteredPending.length ? (
                      <div className="admin-empty-mini">
                        <p>
                          {quickFilter
                            ? pick(
                                lang,
                                "Không có bài chờ duyệt khớp từ khóa.",
                                "Совпадений нет.",
                              )
                            : pick(
                                lang,
                                "Hiện không có bài viết nào đang chờ duyệt.",
                                "Нет статей, ожидающих проверки.",
                              )}
                        </p>
                      </div>
                    ) : (
                      <div className="admin-pending-list">
                        {filteredPending.map((post) => (
                          <div key={post.slug} className="admin-pending-item">
                            <div className="admin-pending-info">
                              <strong>
                                {lang === "ru"
                                  ? post.titleRu || post.titleVi
                                  : post.titleVi}
                              </strong>
                              <small>
                                {post.authorName ||
                                  pick(
                                    lang,
                                    "Chưa có thông tin",
                                    "Нет автора",
                                  )}{" "}
                                ·{" "}
                                {post.submittedAt
                                  ? formatDate(post.submittedAt, lang)
                                  : post.date}
                              </small>
                            </div>
                            <div className="admin-pending-actions">
                              <Link
                                href={`/admin/posts/${encodeURIComponent(post.slug)}`}
                                className="admin-btn-outline is-sm"
                              >
                                {pick(lang, "Xem bài", "Открыть")}
                              </Link>
                              {can("BLOG_MODERATE") && (
                                <>
                                  <button
                                    type="button"
                                    className="admin-btn-primary is-sm"
                                    disabled={submitting}
                                    onClick={() => setApproveTarget(post)}
                                  >
                                    {pick(lang, "Duyệt bài", "Одобрить")}
                                  </button>
                                  <button
                                    type="button"
                                    className="admin-btn-text-danger"
                                    disabled={submitting}
                                    onClick={() => {
                                      setRejectTarget(post);
                                      setRejectReason("");
                                      setActionError("");
                                    }}
                                  >
                                    {pick(lang, "Từ chối", "Отклонить")}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              </section>
            )}
          </>
        )
      )}

      {approveTarget && (
        <div className="admin-modal-backdrop" role="presentation">
          <div
            className="admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="approve-modal-title"
          >
            <h3 id="approve-modal-title">
              {pick(lang, "Xác nhận duyệt bài viết", "Подтвердить публикацию")}
            </h3>
            <p>
              {pick(
                lang,
                `Bạn muốn duyệt và xuất bản bài "${approveTarget.titleVi}"?`,
                `Опубликовать статью «${approveTarget.titleRu || approveTarget.titleVi}»?`,
              )}
            </p>
            <div className="admin-modal-actions">
              <Link
                href={`/admin/posts/${encodeURIComponent(approveTarget.slug)}`}
                className="admin-btn-outline"
              >
                {pick(lang, "Xem nội dung", "Просмотреть текст")}
              </Link>
              <button
                type="button"
                className="admin-btn-outline"
                disabled={submitting}
                onClick={() => setApproveTarget(null)}
              >
                {pick(lang, "Hủy", "Отмена")}
              </button>
              <button
                type="button"
                className="admin-btn-primary"
                disabled={submitting}
                onClick={confirmApprove}
              >
                {submitting
                  ? pick(lang, "Đang duyệt…", "Сохраняем…")
                  : pick(lang, "Duyệt và xuất bản", "Одобрить")}
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectTarget && (
        <div className="admin-modal-backdrop" role="presentation">
          <form
            className="admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reject-modal-title"
            onSubmit={confirmReject}
          >
            <h3 id="reject-modal-title">
              {pick(lang, "Từ chối bài viết", "Отклонить статью")}
            </h3>
            <p>{rejectTarget.titleVi}</p>
            <label className="admin-field">
              <span>
                {pick(
                  lang,
                  "Lý do từ chối (10–1000 ký tự)",
                  "Причина отклонения (10–1000 символов)",
                )}
              </span>
              <textarea
                required
                minLength={10}
                maxLength={1000}
                rows={4}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder={pick(
                  lang,
                  "Nêu rõ phần cần chỉnh sửa để tác giả cập nhật…",
                  "Укажите, что нужно исправить…",
                )}
              />
            </label>
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-btn-outline"
                disabled={submitting}
                onClick={() => setRejectTarget(null)}
              >
                {pick(lang, "Hủy", "Отмена")}
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={submitting}
              >
                {submitting
                  ? pick(lang, "Đang lưu…", "Сохраняем…")
                  : pick(lang, "Xác nhận từ chối", "Отклонить")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
