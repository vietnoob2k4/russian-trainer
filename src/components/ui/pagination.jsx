"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";

/**
 * Compute page items (1-indexed numbers and ellipsis markers).
 */
function buildPageItems(currentZeroBased, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const cur = currentZeroBased + 1;
  if (cur <= 4) {
    return [1, 2, 3, 4, 5, "…", totalPages];
  }
  if (cur >= totalPages - 3) {
    return [
      1,
      "…",
      totalPages - 4,
      totalPages - 3,
      totalPages - 2,
      totalPages - 1,
      totalPages,
    ];
  }
  return [1, "…", cur - 1, cur, cur + 1, "…", totalPages];
}

function Chevron({ dir }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="14"
      height="14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {dir === "prev" ? (
        <polyline points="15 18 9 12 15 6" />
      ) : (
        <polyline points="9 18 15 12 9 6" />
      )}
    </svg>
  );
}

export function Pagination({
  page = 0,
  hasMore = false,
  disabled = false,
  onChange,
  total,
  pageSize = 10,
  rowCount,
  itemLabel,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  showQuickJumper = true,
  extraLeft = null,
}) {
  const { lang } = useTrainer();
  const [jumpInput, setJumpInput] = useState("");
  const hasKnownTotal = typeof total === "number" && Number.isFinite(total);
  const safePageSize = Math.max(1, Number(pageSize) || 10);

  if (!hasKnownTotal) {
    return (
      <div className="ui-pagination-wrap">
        {extraLeft ? (
          <div className="ui-pagination-extra">{extraLeft}</div>
        ) : null}
        <div className="ui-pagination-bar pagination">
          <span className="ui-page-total">
            {pick(lang, `Trang ${page + 1}`, `Стр. ${page + 1}`)}
          </span>
          <div className="ui-pager">
            <button
              type="button"
              className="ui-page-btn is-arrow"
              disabled={disabled || page <= 0}
              aria-label={pick(lang, "Trang trước", "Назад")}
              onClick={() => onChange(page - 1)}
            >
              <Chevron dir="prev" />
            </button>
            <button
              type="button"
              className="ui-page-btn is-active"
              aria-current="page"
              disabled={disabled}
            >
              {page + 1}
            </button>
            <button
              type="button"
              className="ui-page-btn is-arrow"
              disabled={disabled || !hasMore}
              aria-label={pick(lang, "Trang sau", "Вперёд")}
              onClick={() => onChange(page + 1)}
            >
              <Chevron dir="next" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const safeTotal = Math.max(0, total);
  const totalPages = Math.max(1, Math.ceil(safeTotal / safePageSize));
  const safePage = Math.min(Math.max(0, page), totalPages - 1);
  const start = safeTotal === 0 ? 0 : safePage * safePageSize + 1;
  const end =
    safeTotal === 0
      ? 0
      : typeof rowCount === "number" && rowCount > 0
        ? Math.min(safeTotal, safePage * safePageSize + rowCount)
        : Math.min(safeTotal, (safePage + 1) * safePageSize);
  const items = buildPageItems(safePage, totalPages);
  const sizeOptions = pageSizeOptions.includes(safePageSize)
    ? pageSizeOptions
    : [...pageSizeOptions, safePageSize].sort((a, b) => a - b);

  function submitJump(e) {
    e.preventDefault();
    const n = parseInt(jumpInput, 10);
    setJumpInput("");
    if (!Number.isFinite(n) || n < 1) return;
    const clamped = Math.min(totalPages, Math.max(1, n));
    if (clamped - 1 !== safePage) onChange(clamped - 1);
  }

  const suffix = itemLabel ? ` ${itemLabel}` : "";
  const totalText =
    safeTotal === 0
      ? pick(lang, `0 của 0${suffix}`, `0 из 0${suffix}`)
      : pick(
          lang,
          `${start}-${end} của ${safeTotal}${suffix}`,
          `${start}–${end} из ${safeTotal}${suffix}`,
        );

  return (
    <div className="ui-pagination-wrap">
      {extraLeft ? (
        <div className="ui-pagination-extra">{extraLeft}</div>
      ) : null}
      <div className="ui-pagination-bar pagination">
        <span className="ui-page-total">{totalText}</span>

        <div
          className="ui-pager"
          role="navigation"
          aria-label={pick(lang, "Phân trang", "Пагинация")}
        >
          <button
            type="button"
            className="ui-page-btn is-arrow"
            disabled={disabled || safePage <= 0}
            aria-label={pick(lang, "Trang trước", "Назад")}
            onClick={() => onChange(safePage - 1)}
          >
            <Chevron dir="prev" />
          </button>

          {items.map((item, idx) =>
            item === "…" ? (
              <span
                key={`ellipsis-${idx}`}
                className="ui-page-ellipsis"
                aria-hidden="true"
              >
                •••
              </span>
            ) : (
              <button
                key={item}
                type="button"
                className={`ui-page-btn${item - 1 === safePage ? " is-active" : ""}`}
                aria-current={item - 1 === safePage ? "page" : undefined}
                disabled={disabled}
                onClick={() => {
                  if (item - 1 !== safePage) onChange(item - 1);
                }}
              >
                {item}
              </button>
            ),
          )}

          <button
            type="button"
            className="ui-page-btn is-arrow"
            disabled={disabled || safePage + 1 >= totalPages}
            aria-label={pick(lang, "Trang sau", "Вперёд")}
            onClick={() => onChange(safePage + 1)}
          >
            <Chevron dir="next" />
          </button>
        </div>

        {typeof onPageSizeChange === "function" && (
          <select
            className="ui-pagesize-select"
            aria-label={pick(lang, "Số dòng mỗi trang", "На странице")}
            disabled={disabled}
            value={safePageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
          >
            {sizeOptions.map((size) => (
              <option key={size} value={size}>
                {size} / {pick(lang, "trang", "стр.")}
              </option>
            ))}
          </select>
        )}

        {showQuickJumper && safeTotal > 0 && (
          <form className="ui-page-jumper" onSubmit={submitJump}>
            <span>{pick(lang, "Đến", "К")}</span>
            <input
              type="text"
              inputMode="numeric"
              aria-label={pick(lang, "Chuyển đến trang", "Перейти к странице")}
              value={jumpInput}
              disabled={disabled}
              onChange={(e) => setJumpInput(e.target.value.replace(/\D/g, ""))}
            />
            <span>{pick(lang, "Trang", "стр.")}</span>
          </form>
        )}
      </div>
    </div>
  );
}
