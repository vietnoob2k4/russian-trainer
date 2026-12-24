"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { UserAvatarBadge } from "@/components/layout/user-menu";
import { roleName } from "@/lib/shared/permissions";
import { formatDate } from "@/lib/client/constants";
import { pick } from "@/lib/shared/i18n";
import { UserStatusBadge } from "./admin-status-badge";
import { AdminSearchCard, AdminSearchToggleButton } from "./admin-list-chrome";
import { AdminTableFrame } from "./admin-table-frame";

// Colors come from the active theme, see `--adm-seg-*` in admin.css.
const POST_SEGMENTS = [
  {
    key: "published",
    gradStart: "var(--adm-seg-published-1)",
    gradEnd: "var(--adm-seg-published-2)",
    vi: "Đã xuất bản",
    ru: "Опубликовано",
  },
  {
    key: "pending",
    gradStart: "var(--adm-seg-pending-1)",
    gradEnd: "var(--adm-seg-pending-2)",
    vi: "Chờ duyệt",
    ru: "На проверке",
  },
  {
    key: "rejected",
    gradStart: "var(--adm-seg-rejected-1)",
    gradEnd: "var(--adm-seg-rejected-2)",
    vi: "Từ chối",
    ru: "Отклонено",
  },
  {
    key: "draft",
    gradStart: "var(--adm-seg-draft-1)",
    gradEnd: "var(--adm-seg-draft-2)",
    vi: "Bản nháp",
    ru: "Черновик",
  },
  {
    key: "hidden",
    gradStart: "#e2e8f0",
    gradEnd: "#94a3b8",
    vi: "Đã ẩn",
    ru: "Скрыто",
  },
];

function foldText(v) {
  return String(v || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();
}

function GrowthChart({ series, lang }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const width = 620;
  const height = 220;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal = Math.max(4, ...series.map((p) => p.count));
  const step = Math.ceil(maxVal / 4);
  const yMax = step * 4;
  const yTicks = [0, step, step * 2, step * 3, yMax];

  const points = series.map((p, idx) => {
    const x =
      series.length <= 1
        ? padL + innerW / 2
        : padL + (idx / (series.length - 1)) * innerW;
    const y = padT + innerH - (p.count / yMax) * innerH;
    return { ...p, x, y };
  });

  const linePath = points
    .map(
      (pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`,
    )
    .join(" ");
  const areaPath = points.length
    ? `${linePath} L${points[points.length - 1].x.toFixed(1)},${(padT + innerH).toFixed(1)} L${points[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} Z`
    : "";

  const labelStep = Math.max(1, Math.ceil(points.length / 6));
  const activePt = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="admin-chart-wrap">
      {activePt && (
        <div className="admin-chart-readout" role="status">
          <strong>{activePt.date}</strong>:{" "}
          {pick(
            lang,
            `${activePt.count} tài khoản mới`,
            `новых аккаунтов: ${activePt.count}`,
          )}
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="admin-line-svg"
        role="img"
        aria-label={pick(
          lang,
          "Biểu đồ tài khoản đăng ký mới theo ngày",
          "График регистраций по дням",
        )}
      >
        <defs>
          <linearGradient id="russoGrowthArea" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              style={{ stopColor: "var(--adm-chart-2)" }}
              stopOpacity="0.26"
            />
            <stop
              offset="60%"
              style={{ stopColor: "var(--adm-chart-1)" }}
              stopOpacity="0.1"
            />
            <stop
              offset="100%"
              style={{ stopColor: "var(--adm-chart-2)" }}
              stopOpacity="0.01"
            />
          </linearGradient>
          <linearGradient id="russoGrowthStroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" style={{ stopColor: "var(--adm-chart-1)" }} />
            <stop offset="50%" style={{ stopColor: "var(--adm-chart-2)" }} />
            <stop offset="100%" style={{ stopColor: "var(--adm-chart-3)" }} />
          </linearGradient>
        </defs>

        {yTicks.map((val) => {
          const y = padT + innerH - (val / yMax) * innerH;
          return (
            <g key={val}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                style={{ stroke: "var(--adm-line)" }}
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                style={{ fill: "var(--adm-muted)" }}
              >
                {val}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#russoGrowthArea)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="url(#russoGrowthStroke)"
            strokeWidth="2.8"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {points.map((pt, idx) => {
          const showLabel =
            idx === 0 || idx === points.length - 1 || idx % labelStep === 0;
          return (
            <g
              key={pt.date}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              {showLabel && (
                <text
                  x={pt.x}
                  y={height - 8}
                  textAnchor="middle"
                  fontSize="11"
                  style={{ fill: "var(--adm-muted)" }}
                >
                  {pt.label}
                </text>
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={hoverIdx === idx ? 5.5 : 3.5}
                fill="#ffffff"
                style={{ stroke: "var(--adm-chart-2)" }}
                strokeWidth="2.2"
              />
              <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function StatusDonut({ breakdown, lang }) {
  const total =
    breakdown?.total ??
    breakdown?.all ??
    POST_SEGMENTS.reduce((sum, seg) => sum + (breakdown?.[seg.key] || 0), 0);
  const r = 64;
  const cx = 86;
  const cy = 86;
  const circumference = 2 * Math.PI * r;
  const nonZero = POST_SEGMENTS.filter(
    (seg) => (breakdown?.[seg.key] || 0) > 0,
  );
  let offset = 0;

  return (
    <div className="admin-donut-layout">
      <svg
        width="172"
        height="172"
        viewBox="0 0 172 172"
        className="admin-donut-svg"
        role="img"
        aria-label={pick(
          lang,
          `Tổng ${total} bài viết`,
          `Всего статей: ${total}`,
        )}
      >
        <defs>
          {POST_SEGMENTS.map((seg) => (
            <linearGradient
              key={seg.key}
              id={`russoDonut_${seg.key}`}
              x1="0"
              y1="0"
              x2="1"
              y2="1"
            >
              <stop offset="0%" style={{ stopColor: seg.gradStart }} />
              <stop offset="100%" style={{ stopColor: seg.gradEnd }} />
            </linearGradient>
          ))}
        </defs>
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          style={{ stroke: "var(--adm-line)" }}
          strokeWidth="22"
        />
        {total > 0 &&
          nonZero.map((seg) => {
            const count = breakdown[seg.key] || 0;
            const len = (count / total) * circumference;
            const dashOffset = -offset;
            offset += len;
            return (
              <circle
                key={seg.key}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={`url(#russoDonut_${seg.key})`}
                strokeWidth="22"
                strokeDasharray={`${Math.max(0, len - 1.5)} ${circumference}`}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${cx} ${cy})`}
              />
            );
          })}
        <text
          x={cx}
          y={cy - 2}
          textAnchor="middle"
          fontSize="26"
          fontWeight="800"
          style={{ fill: "var(--adm-ink)" }}
        >
          {total}
        </text>
        <text
          x={cx}
          y={cy + 18}
          textAnchor="middle"
          fontSize="11.5"
          style={{ fill: "var(--adm-muted)" }}
        >
          {pick(lang, "Tổng bài viết", "Всего статей")}
        </text>
      </svg>

      <ul className="admin-donut-legend">
        {POST_SEGMENTS.map((seg) => {
          const count = breakdown?.[seg.key] || 0;
          if (count === 0 && !["published", "pending"].includes(seg.key)) {
            return null;
          }
          return (
            <li key={seg.key}>
              <span className="admin-legend-left">
                <i
                  style={{
                    background: `linear-gradient(135deg, ${seg.gradStart}, ${seg.gradEnd})`,
                  }}
                  aria-hidden="true"
                />
                <span>{pick(lang, seg.vi, seg.ru)}</span>
              </span>
              <strong>{count}</strong>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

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
                onClick={() => router.push("/admin/users")}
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
                onClick={() => router.push("/admin/users")}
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
                onClick={() => router.push("/admin/posts")}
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
                onClick={() => router.push("/admin/posts")}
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

            {viewMode !== "TABLES" && (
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
                            "Tăng trưởng người dùng",
                            "Рост пользователей",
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
                          {pick(lang, "Ảnh chụp hiện tại", "Текущее состояние")}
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
