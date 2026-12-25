"use client";

import "@/styles/search-chrome.css";
import Link from "next/link";
import { pick } from "@/lib/shared/i18n";

export function AdminListBar({
  title,
  parentLabel,
  parentHref = "/admin",
  badge = null,
  lang = "vi",
  children,
}) {
  const rootText = parentLabel ?? pick(lang, "Quản trị", "Админ");
  return (
    <header className="admin-list-bar">
      <div className="admin-list-bar-left">
        <nav
          className="admin-list-crumb"
          aria-label={pick(lang, "Đường dẫn trang", "Навигация")}
        >
          <Link href={parentHref} className="admin-list-crumb-root">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
            <span>{rootText}</span>
          </Link>
          <span className="admin-list-crumb-sep" aria-hidden="true">
            /
          </span>
          <h1 className="admin-list-bar-title">{title}</h1>
        </nav>
        {badge ? <span className="admin-list-bar-pill">{badge}</span> : null}
      </div>

      {children ? <div className="admin-bar-actions">{children}</div> : null}
    </header>
  );
}

export function AdminSearchToggleButton({
  open,
  onToggle,
  activeCount = 0,
  lang = "vi",
}) {
  return (
    <button
      type="button"
      aria-expanded={!!open}
      className={open ? "admin-btn-outline" : "admin-btn-primary"}
      onClick={onToggle}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {open ? (
          <>
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
            <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </>
        ) : (
          <>
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </>
        )}
      </svg>
      <span>
        {open
          ? pick(lang, "Ẩn tìm kiếm", "Скрыть поиск")
          : pick(lang, "Tìm kiếm", "Поиск")}
      </span>
      {!open && activeCount > 0 ? (
        <span className="admin-search-count-badge">{activeCount}</span>
      ) : null}
    </button>
  );
}

export function AdminSearchCard({
  open,
  onSubmit,
  onReset,
  submitLabel,
  resetLabel,
  extraActions = null,
  lang = "vi",
  children,
}) {
  if (!open) return null;

  return (
    <section
      className="admin-card admin-search-card admin-the-tim-kiem"
      aria-label={pick(lang, "Khung tìm kiếm và lọc", "Панель поиска")}
    >
      <form
        className="admin-search-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit?.();
        }}
      >
        <div className="admin-search-grid-3">{children}</div>
        <div className="admin-search-actions-center">
          <button type="submit" className="admin-btn-primary">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <span>{submitLabel || pick(lang, "Tìm kiếm", "Найти")}</span>
          </button>
          {onReset ? (
            <button
              type="button"
              className="admin-btn-outline"
              onClick={onReset}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="23 4 23 10 17 10" />
                <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
              </svg>
              <span>{resetLabel || pick(lang, "Đặt lại", "Сбросить")}</span>
            </button>
          ) : null}
          {extraActions}
        </div>
      </form>
    </section>
  );
}
