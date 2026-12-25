"use client";

import { useState } from "react";
import { activityGroups } from "@/lib/shared/activity";
import { roleName } from "@/lib/shared/permissions";
import { pick } from "@/lib/shared/i18n";

// Colors come from the active theme, see `--adm-seg-*`, `--adm-chart-*`, `--adm-pal-*` in admin.css.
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
    gradStart: "#cbd5e1",
    gradEnd: "#94a3b8",
    vi: "Đã ẩn",
    ru: "Скрыто",
  },
];

const BLOG_CATEGORY_META = [
  {
    key: "pronunciation",
    vi: "Phát âm & Chữ cái",
    ru: "Фонетика и алфавит",
    color: "var(--adm-pal-1)",
  },
  {
    key: "grammar",
    vi: "Ngữ pháp cốt lõi",
    ru: "Базовая грамматика",
    color: "var(--adm-pal-2)",
  },
  {
    key: "conversation",
    vi: "Giao tiếp thực tế",
    ru: "Живое общение",
    color: "var(--adm-pal-3)",
  },
  {
    key: "roadmap",
    vi: "Lộ trình & Phương pháp",
    ru: "План и методика",
    color: "var(--adm-pal-4)",
  },
];

const SKILL_META = {
  language: {
    vi: "Ngữ pháp & từ vựng",
    ru: "Грамматика и лексика",
    color: "var(--adm-pal-1)",
  },
  reading: {
    vi: "Đọc hiểu",
    ru: "Чтение",
    color: "var(--adm-pal-2)",
  },
  writing: {
    vi: "Viết & dịch",
    ru: "Письмо и перевод",
    color: "var(--adm-pal-3)",
  },
  listening: {
    vi: "Nghe hiểu",
    ru: "Аудирование",
    color: "var(--adm-pal-4)",
  },
  speaking: {
    vi: "Nói & hội thoại",
    ru: "Говорение",
    color: "var(--adm-pal-5)",
  },
  visual: {
    vi: "Từ vựng qua ảnh",
    ru: "Слова по картинкам",
    color: "var(--adm-pal-6)",
  },
};

const ACTIVITY_COLORS = {
  study: "var(--adm-pal-3)",
  access: "var(--adm-pal-2)",
  page: "var(--adm-pal-4)",
  chat: "var(--adm-pal-5)",
  social: "var(--adm-pal-6)",
  admin: "var(--adm-pal-1)",
};

const PALETTE = [
  "var(--adm-pal-1)",
  "var(--adm-pal-2)",
  "var(--adm-pal-3)",
  "var(--adm-pal-4)",
  "var(--adm-pal-5)",
  "var(--adm-pal-6)",
];

function pct(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

/** Dual-series area/line chart for daily registrations and submitted attempts. */
export function GrowthChart({ series = [], lang }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const [mode, setMode] = useState("both");

  const showUsers = mode === "both" || mode === "users";
  const showAttempts = mode === "both" || mode === "attempts";

  const width = 640;
  const height = 228;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const vals = [];
  for (const p of series) {
    if (showUsers) vals.push(p.count || 0);
    if (showAttempts) vals.push(p.attempts || 0);
  }
  const maxVal = Math.max(4, ...vals);
  const step = Math.ceil(maxVal / 4);
  const yMax = step * 4;
  const yTicks = [0, step, step * 2, step * 3, yMax];

  const points = series.map((p, idx) => {
    const x =
      series.length <= 1
        ? padL + innerW / 2
        : padL + (idx / (series.length - 1)) * innerW;
    const count = p.count || 0;
    const attempts = p.attempts || 0;
    return {
      ...p,
      count,
      attempts,
      x,
      yUsers: padT + innerH - (count / yMax) * innerH,
      yAttempts: padT + innerH - (attempts / yMax) * innerH,
    };
  });

  const buildPaths = (key) => {
    if (!points.length) return { line: "", area: "" };
    const line = points
      .map(
        (pt, i) =>
          `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt[key].toFixed(1)}`,
      )
      .join(" ");
    const baseY = (padT + innerH).toFixed(1);
    const area = `${line} L${points[points.length - 1].x.toFixed(1)},${baseY} L${points[0].x.toFixed(1)},${baseY} Z`;
    return { line, area };
  };

  const userPaths = buildPaths("yUsers");
  const attemptPaths = buildPaths("yAttempts");

  const labelStep = Math.max(1, Math.ceil(points.length / 7));
  const activePt = hoverIdx !== null ? points[hoverIdx] : null;
  const totalUsers = series.reduce((sum, p) => sum + (p.count || 0), 0);
  const totalAttempts = series.reduce((sum, p) => sum + (p.attempts || 0), 0);
  const peakDay = series.reduce(
    (best, cur) =>
      (cur.count || 0) + (cur.attempts || 0) >
      (best?.count || 0) + (best?.attempts || 0)
        ? cur
        : best,
    series[0] || null,
  );

  return (
    <div className="admin-chart-wrap">
      <div className="admin-chart-toolbar">
        <div className="admin-chart-legend-inline">
          {showUsers && (
            <span className="admin-chart-legend-chip">
              <i
                style={{ background: "var(--adm-chart-2)" }}
                aria-hidden="true"
              />
              {pick(lang, "Tài khoản mới", "Новые аккаунты")} (
              <strong>{totalUsers}</strong>)
            </span>
          )}
          {showAttempts && (
            <span className="admin-chart-legend-chip">
              <i
                style={{ background: "var(--adm-chart-b2)" }}
                aria-hidden="true"
              />
              {pick(lang, "Bài tập đã nộp", "Сданные тесты")} (
              <strong>{totalAttempts}</strong>)
            </span>
          )}
        </div>
        <div
          className="admin-mini-tabs"
          role="group"
          aria-label={pick(lang, "Chọn chuỗi dữ liệu", "Выбор данных")}
        >
          {[
            ["both", "Cả hai", "Оба"],
            ["users", "Tài khoản", "Аккаунты"],
            ["attempts", "Bài nộp", "Тесты"],
          ].map(([id, vi, ru]) => (
            <button
              key={id}
              type="button"
              className={mode === id ? "active" : ""}
              onClick={() => setMode(id)}
            >
              {pick(lang, vi, ru)}
            </button>
          ))}
        </div>
      </div>

      <div className="admin-chart-svg-box">
        {activePt && (
          <div className="admin-chart-readout" role="status">
            <strong>{activePt.date}</strong> ·{" "}
            {showUsers &&
              pick(
                lang,
                `${activePt.count} tài khoản mới`,
                `аккаунтов: ${activePt.count}`,
              )}
            {showUsers && showAttempts ? " · " : ""}
            {showAttempts &&
              pick(
                lang,
                `${activePt.attempts} bài nộp`,
                `тестов: ${activePt.attempts}`,
              )}
          </div>
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="admin-line-svg"
          role="img"
          aria-label={pick(
            lang,
            "Biểu đồ tài khoản đăng ký mới và bài nộp theo ngày",
            "График регистраций и сданных тестов по дням",
          )}
        >
          <defs>
            <linearGradient id="russoGrowthArea" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                style={{ stopColor: "var(--adm-chart-2)" }}
                stopOpacity="0.24"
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
            <linearGradient id="russoGrowthAreaB" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                style={{ stopColor: "var(--adm-chart-b2)" }}
                stopOpacity="0.2"
              />
              <stop
                offset="100%"
                style={{ stopColor: "var(--adm-chart-b2)" }}
                stopOpacity="0.01"
              />
            </linearGradient>
            <linearGradient id="russoGrowthStrokeB" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" style={{ stopColor: "var(--adm-chart-b1)" }} />
              <stop
                offset="100%"
                style={{ stopColor: "var(--adm-chart-b2)" }}
              />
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
                  strokeDasharray={val > 0 ? "3 3" : undefined}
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

          {activePt && (
            <line
              x1={activePt.x}
              y1={padT}
              x2={activePt.x}
              y2={padT + innerH}
              style={{ stroke: "var(--adm-muted)" }}
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.55"
            />
          )}

          {showAttempts && attemptPaths.area && (
            <path d={attemptPaths.area} fill="url(#russoGrowthAreaB)" />
          )}
          {showUsers && userPaths.area && (
            <path d={userPaths.area} fill="url(#russoGrowthArea)" />
          )}

          {showAttempts && attemptPaths.line && (
            <path
              d={attemptPaths.line}
              fill="none"
              stroke="url(#russoGrowthStrokeB)"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {showUsers && userPaths.line && (
            <path
              d={userPaths.line}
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
            const active = hoverIdx === idx;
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
                {showAttempts && (
                  <circle
                    cx={pt.x}
                    cy={pt.yAttempts}
                    r={active ? 5 : 3}
                    fill="#ffffff"
                    style={{ stroke: "var(--adm-chart-b2)" }}
                    strokeWidth="2.2"
                  />
                )}
                {showUsers && (
                  <circle
                    cx={pt.x}
                    cy={pt.yUsers}
                    r={active ? 5.5 : 3.5}
                    fill="#ffffff"
                    style={{ stroke: "var(--adm-chart-2)" }}
                    strokeWidth="2.2"
                  />
                )}
                <rect
                  x={
                    pt.x - Math.max(8, innerW / Math.max(1, points.length) / 2)
                  }
                  y={padT}
                  width={Math.max(16, innerW / Math.max(1, points.length))}
                  height={innerH + 10}
                  fill="transparent"
                />
              </g>
            );
          })}
        </svg>
      </div>

      {peakDay && (
        <div className="admin-chart-footer-pills">
          <span className="admin-chart-stat-pill">
            {pick(lang, "Ngày cao điểm:", "Пиковый день:")}{" "}
            <strong>{peakDay.label}</strong> (
            {pick(
              lang,
              `${peakDay.count} TK · ${peakDay.attempts} bài`,
              `${peakDay.count} акк. · ${peakDay.attempts} тест.`,
            )}
            )
          </span>
        </div>
      )}
    </div>
  );
}

/** Interactive donut chart for blog post statuses. */
export function StatusDonut({ breakdown, lang }) {
  const [hoverKey, setHoverKey] = useState(null);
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

  const activeSeg = hoverKey
    ? POST_SEGMENTS.find((s) => s.key === hoverKey)
    : null;
  const activeCount = activeSeg ? breakdown?.[activeSeg.key] || 0 : total;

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
            const isHovered = hoverKey === seg.key;
            const dimmed = hoverKey && !isHovered;
            return (
              <circle
                key={seg.key}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke={`url(#russoDonut_${seg.key})`}
                strokeWidth={isHovered ? 25 : 22}
                opacity={dimmed ? 0.42 : 1}
                strokeDasharray={`${Math.max(0, len - 1.5)} ${circumference}`}
                strokeDashoffset={dashOffset}
                transform={`rotate(-90 ${cx} ${cy})`}
                style={{ cursor: "pointer", transition: "opacity 140ms ease" }}
                onMouseEnter={() => setHoverKey(seg.key)}
                onMouseLeave={() => setHoverKey(null)}
              />
            );
          })}
        <text
          x={cx}
          y={cy - 2}
          textAnchor="middle"
          fontSize="24"
          fontWeight="800"
          style={{ fill: "var(--adm-ink)" }}
        >
          {activeCount}
        </text>
        <text
          x={cx}
          y={cy + 17}
          textAnchor="middle"
          fontSize="11"
          style={{ fill: "var(--adm-muted)" }}
        >
          {activeSeg
            ? `${pick(lang, activeSeg.vi, activeSeg.ru)} (${pct(activeCount, total)}%)`
            : pick(lang, "Tổng bài viết", "Всего статей")}
        </text>
      </svg>

      <ul className="admin-donut-legend">
        {POST_SEGMENTS.map((seg) => {
          const count = breakdown?.[seg.key] || 0;
          if (count === 0 && !["published", "pending"].includes(seg.key)) {
            return null;
          }
          const isHovered = hoverKey === seg.key;
          return (
            <li
              key={seg.key}
              className={isHovered ? "is-active" : ""}
              onMouseEnter={() => setHoverKey(seg.key)}
              onMouseLeave={() => setHoverKey(null)}
            >
              <span className="admin-legend-left">
                <i
                  style={{
                    background: `linear-gradient(135deg, ${seg.gradStart}, ${seg.gradEnd})`,
                  }}
                  aria-hidden="true"
                />
                <span>{pick(lang, seg.vi, seg.ru)}</span>
              </span>
              <strong>
                {count}
                {total > 0 && (
                  <small className="admin-legend-pct">
                    {" "}
                    ({pct(count, total)}%)
                  </small>
                )}
              </strong>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Dual-axis grouped column chart for Exams & Attempts per CEFR level (A1–C2). */
export function CefrBarChart({ breakdown = [], lang }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const width = 520;
  const height = 224;
  const padL = 36;
  const padR = 36;
  const padT = 18;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const examMax = Math.max(4, ...breakdown.map((d) => d.exams || 0));
  const examStep = Math.ceil(examMax / 4);
  const examYMax = examStep * 4;

  const attMax = Math.max(4, ...breakdown.map((d) => d.attempts || 0));
  const attStep = Math.ceil(attMax / 4);
  const attYMax = attStep * 4;

  const slotW = innerW / Math.max(1, breakdown.length);
  const barW = Math.min(20, Math.max(10, slotW * 0.28));
  const gap = 5;

  const totalExams = breakdown.reduce((s, d) => s + (d.exams || 0), 0);
  const totalAttempts = breakdown.reduce((s, d) => s + (d.attempts || 0), 0);
  const activeItem = hoverIdx !== null ? breakdown[hoverIdx] : null;

  return (
    <div className="admin-chart-wrap">
      <div className="admin-chart-toolbar">
        <div className="admin-chart-legend-inline">
          <span className="admin-chart-legend-chip">
            <i
              style={{ background: "var(--adm-chart-2)" }}
              aria-hidden="true"
            />
            {pick(lang, "Đề hiện có", "Активные тесты")} (
            <strong>{totalExams}</strong>)
          </span>
          <span className="admin-chart-legend-chip">
            <i
              style={{ background: "var(--adm-chart-b2)" }}
              aria-hidden="true"
            />
            {pick(lang, "Lượt làm bài", "Попытки")} (
            <strong>{totalAttempts}</strong>)
          </span>
        </div>
      </div>

      <div className="admin-chart-svg-box">
        {activeItem && (
          <div className="admin-chart-readout" role="status">
            <strong>{activeItem.level}</strong> ·{" "}
            {pick(
              lang,
              `${activeItem.exams} đề · ${activeItem.attempts} lượt làm`,
              `${activeItem.exams} тест. · ${activeItem.attempts} поп.`,
            )}
            {activeItem.avgScore !== null &&
              ` · ${pick(lang, `TB ${activeItem.avgScore}/100`, `Ср. ${activeItem.avgScore}/100`)}`}
          </div>
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="admin-line-svg"
          role="img"
          aria-label={pick(
            lang,
            "Biểu đồ đề thi và lượt làm bài theo trình độ CEFR",
            "График тестов и попыток по уровням CEFR",
          )}
        >
          <defs>
            <linearGradient id="russoCefrExam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: "var(--adm-chart-1)" }} />
              <stop offset="100%" style={{ stopColor: "var(--adm-chart-3)" }} />
            </linearGradient>
            <linearGradient id="russoCefrAttempt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: "var(--adm-chart-b1)" }} />
              <stop
                offset="100%"
                style={{ stopColor: "var(--adm-chart-b2)" }}
              />
            </linearGradient>
          </defs>

          {[0, 1, 2, 3, 4].map((tick) => {
            const y = padT + innerH - (tick / 4) * innerH;
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  style={{ stroke: "var(--adm-line)" }}
                  strokeWidth="1"
                  strokeDasharray={tick > 0 ? "3 3" : undefined}
                />
                <text
                  x={padL - 7}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10.5"
                  style={{ fill: "var(--adm-chart-2)" }}
                >
                  {tick * examStep}
                </text>
                <text
                  x={width - padR + 7}
                  y={y + 4}
                  textAnchor="start"
                  fontSize="10.5"
                  style={{ fill: "var(--adm-chart-b2)" }}
                >
                  {tick * attStep}
                </text>
              </g>
            );
          })}

          {breakdown.map((item, idx) => {
            const cx = padL + slotW * idx + slotW / 2;
            const hExam = ((item.exams || 0) / examYMax) * innerH;
            const hAtt = ((item.attempts || 0) / attYMax) * innerH;
            const xExam = cx - barW - gap / 2;
            const xAtt = cx + gap / 2;
            const hovered = hoverIdx === idx;
            return (
              <g
                key={item.level}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                style={{ cursor: "pointer" }}
              >
                {hovered && (
                  <rect
                    x={padL + slotW * idx + 4}
                    y={padT}
                    width={Math.max(0, slotW - 8)}
                    height={innerH}
                    rx="6"
                    style={{ fill: "var(--adm-line)" }}
                    opacity="0.35"
                  />
                )}
                <rect
                  x={xExam}
                  y={padT + innerH - hExam}
                  width={barW}
                  height={Math.max(2, hExam)}
                  rx="4"
                  fill="url(#russoCefrExam)"
                  opacity={hoverIdx !== null && !hovered ? 0.55 : 1}
                />
                <rect
                  x={xAtt}
                  y={padT + innerH - hAtt}
                  width={barW}
                  height={Math.max(2, hAtt)}
                  rx="4"
                  fill="url(#russoCefrAttempt)"
                  opacity={hoverIdx !== null && !hovered ? 0.55 : 1}
                />
                {item.exams > 0 && hExam > 14 && (
                  <text
                    x={xExam + barW / 2}
                    y={padT + innerH - hExam - 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    style={{ fill: "var(--adm-ink)" }}
                  >
                    {item.exams}
                  </text>
                )}
                {item.attempts > 0 && hAtt > 14 && (
                  <text
                    x={xAtt + barW / 2}
                    y={padT + innerH - hAtt - 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    style={{ fill: "var(--adm-chart-b2)" }}
                  >
                    {item.attempts}
                  </text>
                )}
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="700"
                  style={{
                    fill: hovered ? "var(--adm-ink)" : "var(--adm-muted)",
                  }}
                >
                  {item.level}
                </text>
                <rect
                  x={padL + slotW * idx}
                  y={padT}
                  width={slotW}
                  height={innerH + padB}
                  fill="transparent"
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div className="admin-cefr-chips">
        {breakdown.map((item) => (
          <span key={item.level} className="admin-chart-stat-pill">
            <strong>{item.level}:</strong>{" "}
            {item.avgScore !== null
              ? `${item.avgScore}${pick(lang, "đ", " б.")}`
              : "—"}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Vertical column chart for attempt score distribution bands. */
export function ScoreDistributionChart({ distribution, lang }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const bands = [
    {
      key: "excellent",
      labelVi: "85–100",
      labelRu: "85–100",
      descVi: "Xuất sắc",
      descRu: "Отлично",
      color: "var(--adm-pal-2)",
    },
    {
      key: "good",
      labelVi: "70–84",
      labelRu: "70–84",
      descVi: "Khá",
      descRu: "Хорошо",
      color: "var(--adm-pal-4)",
    },
    {
      key: "average",
      labelVi: "50–69",
      labelRu: "50–69",
      descVi: "Trung bình",
      descRu: "Средне",
      color: "var(--adm-pal-3)",
    },
    {
      key: "needsWork",
      labelVi: "0–49",
      labelRu: "0–49",
      descVi: "Cần cố gắng",
      descRu: "Слабо",
      color: "var(--adm-pal-1)",
    },
    {
      key: "unscored",
      labelVi: "Chờ chấm",
      labelRu: "Без оценки",
      descVi: "Tự luận / Nói",
      descRu: "Устно / эссе",
      color: "#94a3b8",
    },
  ];

  const total = distribution?.total || 0;
  const values = bands.map((b) => distribution?.[b.key] || 0);
  const maxVal = Math.max(4, ...values);
  const step = Math.ceil(maxVal / 4);
  const yMax = step * 4;

  const width = 520;
  const height = 224;
  const padL = 34;
  const padR = 14;
  const padT = 22;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const slotW = innerW / bands.length;
  const barW = Math.min(36, slotW * 0.52);

  const activeBand = hoverIdx !== null ? bands[hoverIdx] : null;
  const activeCount = activeBand ? distribution?.[activeBand.key] || 0 : 0;

  return (
    <div className="admin-chart-wrap">
      <div className="admin-chart-toolbar">
        <div className="admin-chart-legend-inline">
          <span className="admin-chart-legend-chip">
            {pick(lang, "Điểm TB:", "Средний балл:")}{" "}
            <strong>
              {distribution?.averageScore !== null &&
              distribution?.averageScore !== undefined
                ? `${distribution.averageScore}/100`
                : "—"}
            </strong>
          </span>
          <span className="admin-chart-legend-chip">
            {pick(lang, "Tổng bài nộp:", "Всего попыток:")}{" "}
            <strong>{total}</strong>
          </span>
        </div>
      </div>

      <div className="admin-chart-svg-box">
        {activeBand && (
          <div className="admin-chart-readout" role="status">
            <strong>{pick(lang, activeBand.descVi, activeBand.descRu)}</strong>:{" "}
            {activeCount} ({pct(activeCount, total)}%)
          </div>
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="admin-line-svg"
          role="img"
          aria-label={pick(
            lang,
            "Biểu đồ phổ điểm bài làm",
            "Распределение оценок за тесты",
          )}
        >
          {[0, 1, 2, 3, 4].map((tick) => {
            const y = padT + innerH - (tick / 4) * innerH;
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  style={{ stroke: "var(--adm-line)" }}
                  strokeWidth="1"
                  strokeDasharray={tick > 0 ? "3 3" : undefined}
                />
                <text
                  x={padL - 7}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10.5"
                  style={{ fill: "var(--adm-muted)" }}
                >
                  {tick * step}
                </text>
              </g>
            );
          })}

          {bands.map((band, idx) => {
            const count = distribution?.[band.key] || 0;
            const h = (count / yMax) * innerH;
            const cx = padL + slotW * idx + slotW / 2;
            const x = cx - barW / 2;
            const y = padT + innerH - h;
            const hovered = hoverIdx === idx;
            return (
              <g
                key={band.key}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                style={{ cursor: "pointer" }}
              >
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(3, h)}
                  rx="6"
                  style={{ fill: band.color }}
                  opacity={hoverIdx !== null && !hovered ? 0.55 : 1}
                />
                <text
                  x={cx}
                  y={Math.max(13, y - 6)}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  style={{ fill: "var(--adm-ink)" }}
                >
                  {count}
                </text>
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  style={{
                    fill: hovered ? "var(--adm-ink)" : "var(--adm-muted)",
                  }}
                >
                  {pick(lang, band.labelVi, band.labelRu)}
                </text>
                <rect
                  x={padL + slotW * idx}
                  y={padT}
                  width={slotW}
                  height={innerH + padB}
                  fill="transparent"
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div className="admin-chart-footer-pills">
        <span className="admin-chart-stat-pill">
          {pick(lang, "Luyện tập:", "Тренировка:")}{" "}
          <strong>{distribution?.practiceCount || 0}</strong>
        </span>
        <span className="admin-chart-stat-pill">
          {pick(lang, "Chế độ thi:", "Экзамен:")}{" "}
          <strong>{distribution?.examCount || 0}</strong>
        </span>
        <span className="admin-chart-stat-pill">
          {pick(lang, "Đã chấm điểm:", "С оценкой:")}{" "}
          <strong>{distribution?.scoredTotal || 0}</strong>
        </span>
      </div>
    </div>
  );
}

/** Horizontal ranked bars for activity_log groups within the selected period. */
export function ActivityGroupChart({ breakdown, lang }) {
  const total = breakdown?.total || 0;
  const groups = breakdown?.groups || {};
  const rows = Object.entries(activityGroups)
    .map(([key, [vi, ru]]) => ({
      key,
      label: pick(lang, vi, ru),
      count: groups[key] || 0,
      color: ACTIVITY_COLORS[key] || "var(--adm-chart-2)",
    }))
    .sort((a, b) => b.count - a.count);

  const maxCount = Math.max(1, ...rows.map((r) => r.count));

  return (
    <div className="admin-hbar-wrap">
      <div className="admin-hbar-list">
        {rows.map((row) => {
          const widthPct = row.count
            ? Math.max(4, (row.count / maxCount) * 100)
            : 0;
          return (
            <div key={row.key} className="admin-hbar-row">
              <div className="admin-hbar-meta">
                <span className="admin-hbar-label">
                  <i style={{ background: row.color }} aria-hidden="true" />
                  {row.label}
                </span>
                <strong className="admin-hbar-val">
                  {row.count}
                  <small> ({pct(row.count, total)}%)</small>
                </strong>
              </div>
              <div className="admin-hbar-track">
                <div
                  className="admin-hbar-fill"
                  style={{ width: `${widthPct}%`, background: row.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="admin-chart-footer-pills">
        <span className="admin-chart-stat-pill">
          {pick(lang, "Đăng nhập:", "Входов:")}{" "}
          <strong>{breakdown?.logins || 0}</strong>
        </span>
        <span className="admin-chart-stat-pill">
          {pick(lang, "Nộp bài:", "Сдано тестов:")}{" "}
          <strong>{breakdown?.submissions || 0}</strong>
        </span>
        <span className="admin-chart-stat-pill">
          {pick(lang, "Tổng sự kiện:", "Всего событий:")}{" "}
          <strong>{total}</strong>
        </span>
      </div>
    </div>
  );
}

/** Horizontal ranked bars for shared question bank across 6 Russian skills. */
export function QuestionSkillChart({
  skills = [],
  examsByOrigin = {},
  totals = {},
  lang,
}) {
  const totalQuestions = skills.reduce((s, item) => s + (item.count || 0), 0);
  const rows = [...skills]
    .map((item) => {
      const meta = SKILL_META[item.skill] || SKILL_META.language;
      return {
        skill: item.skill,
        label: pick(lang, meta.vi, meta.ru),
        count: item.count || 0,
        color: meta.color,
      };
    })
    .sort((a, b) => b.count - a.count);

  const maxCount = Math.max(1, ...rows.map((r) => r.count));

  return (
    <div className="admin-hbar-wrap">
      <div className="admin-hbar-list">
        {rows.map((row) => {
          const widthPct = row.count
            ? Math.max(4, (row.count / maxCount) * 100)
            : 0;
          return (
            <div key={row.skill} className="admin-hbar-row">
              <div className="admin-hbar-meta">
                <span className="admin-hbar-label">
                  <i style={{ background: row.color }} aria-hidden="true" />
                  {row.label}
                </span>
                <strong className="admin-hbar-val">
                  {row.count}
                  <small> ({pct(row.count, totalQuestions)}%)</small>
                </strong>
              </div>
              <div className="admin-hbar-track">
                <div
                  className="admin-hbar-fill"
                  style={{ width: `${widthPct}%`, background: row.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="admin-chart-footer-pills">
        <span className="admin-chart-stat-pill">
          {pick(lang, "Đề mẫu:", "Шаблоны:")}{" "}
          <strong>{examsByOrigin.sample || 0}</strong>
        </span>
        <span className="admin-chart-stat-pill">
          {pick(lang, "Đề AI:", "ИИ-тесты:")}{" "}
          <strong>{examsByOrigin.ai || 0}</strong>
        </span>
        <span className="admin-chart-stat-pill">
          {pick(lang, "Đề quản trị:", "От админа:")}{" "}
          <strong>{examsByOrigin.admin || 0}</strong>
        </span>
        <span className="admin-chart-stat-pill">
          {pick(lang, "Lớp / Giao bài:", "Классы / Задания:")}{" "}
          <strong>
            {totals.classCount || 0}/{totals.assignmentCount || 0}
          </strong>
        </span>
      </div>
    </div>
  );
}

/** Interactive Role Donut + Account health status bar. */
export function UserRoleChart({ breakdown, lang }) {
  const [hoverCode, setHoverCode] = useState(null);
  const roles = breakdown?.roles || [];
  const totalUsers = breakdown?.total || 0;
  const totalRoleAssigns = roles.reduce((s, r) => s + (r.count || 0), 0);

  const r = 56;
  const cx = 74;
  const cy = 74;
  const circumference = 2 * Math.PI * r;
  let offset = 0;

  const coloredRoles = roles.map((role, idx) => ({
    ...role,
    label: roleName(role, lang),
    color: PALETTE[idx % PALETTE.length],
  }));

  const hovered = hoverCode
    ? coloredRoles.find((item) => item.code === hoverCode)
    : null;

  const active = breakdown?.active || 0;
  const locked = breakdown?.locked || 0;
  const disabled = breakdown?.disabled || 0;

  return (
    <div className="admin-role-chart-stack">
      <div className="admin-donut-layout">
        <svg
          width="148"
          height="148"
          viewBox="0 0 148 148"
          className="admin-donut-svg"
          role="img"
          aria-label={pick(
            lang,
            `Cơ cấu ${totalUsers} tài khoản theo vai trò`,
            `Распределение ${totalUsers} аккаунтов по ролям`,
          )}
        >
          <circle
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            style={{ stroke: "var(--adm-line)" }}
            strokeWidth="20"
          />
          {totalRoleAssigns > 0 &&
            coloredRoles.map((seg) => {
              const len = (seg.count / totalRoleAssigns) * circumference;
              const dashOffset = -offset;
              offset += len;
              const isHover = hoverCode === seg.code;
              return (
                <circle
                  key={seg.code}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  style={{
                    stroke: seg.color,
                    cursor: "pointer",
                    transition: "opacity 140ms ease",
                  }}
                  strokeWidth={isHover ? 23 : 20}
                  opacity={hoverCode && !isHover ? 0.42 : 1}
                  strokeDasharray={`${Math.max(0, len - 1.5)} ${circumference}`}
                  strokeDashoffset={dashOffset}
                  transform={`rotate(-90 ${cx} ${cy})`}
                  onMouseEnter={() => setHoverCode(seg.code)}
                  onMouseLeave={() => setHoverCode(null)}
                />
              );
            })}
          <text
            x={cx}
            y={cy - 2}
            textAnchor="middle"
            fontSize="22"
            fontWeight="800"
            style={{ fill: "var(--adm-ink)" }}
          >
            {hovered ? hovered.count : totalUsers}
          </text>
          <text
            x={cx}
            y={cy + 15}
            textAnchor="middle"
            fontSize="10.5"
            style={{ fill: "var(--adm-muted)" }}
          >
            {hovered
              ? `${pct(hovered.count, totalUsers)}% · ${
                  hovered.label.length > 10
                    ? `${hovered.label.slice(0, 9)}…`
                    : hovered.label
                }`
              : pick(lang, "Tài khoản", "Аккаунты")}
          </text>
        </svg>

        <ul className="admin-donut-legend">
          {coloredRoles.map((seg) => (
            <li
              key={seg.code}
              className={hoverCode === seg.code ? "is-active" : ""}
              onMouseEnter={() => setHoverCode(seg.code)}
              onMouseLeave={() => setHoverCode(null)}
            >
              <span className="admin-legend-left">
                <i style={{ background: seg.color }} aria-hidden="true" />
                <span>{seg.label}</span>
              </span>
              <strong>
                {seg.count}
                {totalUsers > 0 && (
                  <small className="admin-legend-pct">
                    {" "}
                    ({pct(seg.count, totalUsers)}%)
                  </small>
                )}
              </strong>
            </li>
          ))}
        </ul>
      </div>

      <div className="admin-stacked-section">
        <div className="admin-stacked-head">
          <span>{pick(lang, "Trạng thái tài khoản", "Статус аккаунтов")}</span>
          <small>
            {pick(
              lang,
              `${active} hoạt động · ${locked} tạm khóa · ${disabled} đã khóa`,
              `${active} акт. · ${locked} врем. · ${disabled} забл.`,
            )}
          </small>
        </div>
        <div
          className="admin-stacked-bar"
          role="img"
          aria-label={pick(
            lang,
            "Tỷ lệ trạng thái tài khoản",
            "Соотношение статусов аккаунтов",
          )}
        >
          {totalUsers > 0 ? (
            <>
              {active > 0 && (
                <div
                  style={{
                    width: `${(active / totalUsers) * 100}%`,
                    background: "var(--adm-pal-2)",
                  }}
                />
              )}
              {locked > 0 && (
                <div
                  style={{
                    width: `${(locked / totalUsers) * 100}%`,
                    background: "var(--adm-pal-3)",
                  }}
                />
              )}
              {disabled > 0 && (
                <div
                  style={{
                    width: `${(disabled / totalUsers) * 100}%`,
                    background: "var(--adm-pal-1)",
                  }}
                />
              )}
            </>
          ) : null}
        </div>
        <div className="admin-chart-footer-pills">
          <span className="admin-chart-stat-pill">
            <i
              className="admin-dot-mini"
              style={{ background: "var(--adm-pal-2)" }}
              aria-hidden="true"
            />
            {pick(lang, "Hoạt động:", "Активны:")} <strong>{active}</strong>
          </span>
          <span className="admin-chart-stat-pill">
            <i
              className="admin-dot-mini"
              style={{ background: "var(--adm-pal-3)" }}
              aria-hidden="true"
            />
            {pick(lang, "Tạm khóa:", "Врем. блок:")} <strong>{locked}</strong>
          </span>
          <span className="admin-chart-stat-pill">
            <i
              className="admin-dot-mini"
              style={{ background: "var(--adm-pal-1)" }}
              aria-hidden="true"
            />
            {pick(lang, "Đã khóa:", "Заблокированы:")}{" "}
            <strong>{disabled}</strong>
          </span>
        </div>
      </div>
    </div>
  );
}

/** Blog categories horizontal bars + Reader feedback processing ratio. */
export function BlogAndFeedbackChart({ categories = {}, feedback = {}, lang }) {
  const totalPosts = BLOG_CATEGORY_META.reduce(
    (s, c) => s + (categories?.[c.key] || 0),
    0,
  );
  const maxCat = Math.max(
    1,
    ...BLOG_CATEGORY_META.map((c) => categories?.[c.key] || 0),
  );

  const fbTotal = feedback?.total || 0;
  const fbNew = feedback?.new || 0;
  const fbDone = feedback?.done || 0;
  const byCat = feedback?.byCategory || {};
  const fbCats = [
    ["lesson", "Bài học", "Уроки"],
    ["exam", "Bài tập", "Тесты"],
    ["feature", "Tính năng", "Функции"],
    ["bug", "Báo lỗi", "Ошибки"],
    ["report", "Phản ánh", "Жалобы"],
    ["other", "Khác", "Другое"],
  ];

  return (
    <div className="admin-hbar-wrap">
      <div className="admin-hbar-list">
        {BLOG_CATEGORY_META.map((cat) => {
          const count = categories?.[cat.key] || 0;
          const widthPct = count ? Math.max(4, (count / maxCat) * 100) : 0;
          return (
            <div key={cat.key} className="admin-hbar-row">
              <div className="admin-hbar-meta">
                <span className="admin-hbar-label">
                  <i style={{ background: cat.color }} aria-hidden="true" />
                  {pick(lang, cat.vi, cat.ru)}
                </span>
                <strong className="admin-hbar-val">
                  {count}
                  <small> ({pct(count, totalPosts)}%)</small>
                </strong>
              </div>
              <div className="admin-hbar-track">
                <div
                  className="admin-hbar-fill"
                  style={{ width: `${widthPct}%`, background: cat.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="admin-stacked-section">
        <div className="admin-stacked-head">
          <span>
            {pick(lang, "Tình trạng xử lý góp ý", "Обработка отзывов")}
          </span>
          <small>
            {pick(
              lang,
              `${fbNew} mới · ${fbDone} đã xử lý (Tổng ${fbTotal})`,
              `${fbNew} новых · ${fbDone} обработано (Всего ${fbTotal})`,
            )}
          </small>
        </div>
        <div
          className="admin-stacked-bar"
          role="img"
          aria-label={pick(
            lang,
            "Tỷ lệ xử lý góp ý bạn đọc",
            "Статус обработки отзывов",
          )}
        >
          {fbTotal > 0 && (
            <>
              {fbDone > 0 && (
                <div
                  style={{
                    width: `${(fbDone / fbTotal) * 100}%`,
                    background: "var(--adm-pal-2)",
                  }}
                />
              )}
              {fbNew > 0 && (
                <div
                  style={{
                    width: `${(fbNew / fbTotal) * 100}%`,
                    background: "var(--adm-pal-3)",
                  }}
                />
              )}
            </>
          )}
        </div>
        <div className="admin-chart-footer-pills">
          {fbCats.map(([key, vi, ru]) => (
            <span key={key} className="admin-chart-stat-pill">
              {pick(lang, vi, ru)}: <strong>{byCat[key] || 0}</strong>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Category & CEFR level charts for BlogOverviewScreen (blog staff). */
export function BlogCategoryLevelCharts({
  categories = {},
  levels = [],
  lang,
}) {
  const totalPosts = BLOG_CATEGORY_META.reduce(
    (s, c) => s + (categories?.[c.key] || 0),
    0,
  );
  const maxCat = Math.max(
    1,
    ...BLOG_CATEGORY_META.map((c) => categories?.[c.key] || 0),
  );
  const maxLvl = Math.max(4, ...levels.map((l) => l.count || 0));
  const step = Math.ceil(maxLvl / 4);
  const yMax = step * 4;

  const width = 480;
  const height = 196;
  const padL = 32;
  const padR = 12;
  const padT = 18;
  const padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;
  const slotW = innerW / Math.max(1, levels.length);
  const barW = Math.min(30, slotW * 0.48);

  return (
    <section className="admin-charts-grid-even">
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
              <h2>{pick(lang, "Chuyên mục bài viết", "Рубрики статей")}</h2>
              <small>
                {pick(
                  lang,
                  `Tổng ${totalPosts} bài theo chủ đề`,
                  `Всего ${totalPosts} статей по темам`,
                )}
              </small>
            </div>
          </div>
        </div>
        <div className="admin-colored-body">
          <div className="admin-hbar-list">
            {BLOG_CATEGORY_META.map((cat) => {
              const count = categories?.[cat.key] || 0;
              const widthPct = count ? Math.max(4, (count / maxCat) * 100) : 0;
              return (
                <div key={cat.key} className="admin-hbar-row">
                  <div className="admin-hbar-meta">
                    <span className="admin-hbar-label">
                      <i style={{ background: cat.color }} aria-hidden="true" />
                      {pick(lang, cat.vi, cat.ru)}
                    </span>
                    <strong className="admin-hbar-val">
                      {count}
                      <small> ({pct(count, totalPosts)}%)</small>
                    </strong>
                  </div>
                  <div className="admin-hbar-track">
                    <div
                      className="admin-hbar-fill"
                      style={{ width: `${widthPct}%`, background: cat.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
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
                <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
              </svg>
            </span>
            <div>
              <h2>
                {pick(
                  lang,
                  "Phân bổ trình độ CEFR",
                  "Распределение по уровням",
                )}
              </h2>
              <small>{pick(lang, "Từ A1 đến C2", "От A1 до C2")}</small>
            </div>
          </div>
        </div>
        <div className="admin-colored-body">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="admin-line-svg"
            role="img"
            aria-label={pick(
              lang,
              "Biểu đồ bài viết theo trình độ CEFR",
              "Статьи по уровням CEFR",
            )}
          >
            {[0, 1, 2, 3, 4].map((tick) => {
              const y = padT + innerH - (tick / 4) * innerH;
              return (
                <g key={tick}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={width - padR}
                    y2={y}
                    style={{ stroke: "var(--adm-line)" }}
                    strokeWidth="1"
                    strokeDasharray={tick > 0 ? "3 3" : undefined}
                  />
                  <text
                    x={padL - 7}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="10.5"
                    style={{ fill: "var(--adm-muted)" }}
                  >
                    {tick * step}
                  </text>
                </g>
              );
            })}
            {levels.map((item, idx) => {
              const count = item.count || 0;
              const h = (count / yMax) * innerH;
              const cx = padL + slotW * idx + slotW / 2;
              const y = padT + innerH - h;
              return (
                <g key={item.level}>
                  <rect
                    x={cx - barW / 2}
                    y={y}
                    width={barW}
                    height={Math.max(3, h)}
                    rx="5"
                    style={{ fill: PALETTE[idx % PALETTE.length] }}
                  />
                  <text
                    x={cx}
                    y={Math.max(12, y - 5)}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="700"
                    style={{ fill: "var(--adm-ink)" }}
                  >
                    {count}
                  </text>
                  <text
                    x={cx}
                    y={height - 8}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    style={{ fill: "var(--adm-muted)" }}
                  >
                    {item.level}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </article>
    </section>
  );
}
