"use client";

import { useEffect, useRef } from "react";
import { pick } from "@/lib/shared/i18n";

/** Without case, accents and đ, so that "bai viet" finds "Bài viết". */
const fold = (text) =>
  String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d");

/**
 * The menu narrowed to entries that hold every word of `query`, in either
 * language and in their own name or that of their group.
 */
export function searchMenu(modules, query) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return modules;
  return modules
    .map((mod) => ({
      ...mod,
      operations: (mod.operations || []).filter((op) => {
        const text = fold([op.name, op.nameRu, mod.name, mod.nameRu].join(" "));
        return words.every((word) => text.includes(word));
      }),
    }))
    .filter((mod) => mod.operations.length > 0);
}

/** The search box above the menu; a button that unfolds a folded menu. */
export function MenuSearch({ query, onQuery, onSubmit, mini, onUnfold, lang }) {
  const input = useRef(null);
  const focusNext = useRef(false);
  const label = pick(lang, "Tìm trong menu", "Поиск по меню");

  useEffect(() => {
    if (mini || !focusNext.current) return;
    focusNext.current = false;
    input.current?.focus();
  }, [mini]);

  const icon = (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-4-4" />
    </svg>
  );
  if (mini)
    return (
      <button
        type="button"
        className="admin-menu-search"
        aria-label={label}
        title={label}
        onClick={() => {
          focusNext.current = true;
          onUnfold();
        }}
      >
        {icon}
      </button>
    );
  return (
    <form
      className="admin-menu-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {icon}
      <input
        ref={input}
        value={query}
        maxLength={60}
        autoComplete="off"
        enterKeyHint="go"
        aria-label={label}
        placeholder={pick(lang, "Tìm chức năng…", "Найти раздел…")}
        onChange={(e) => onQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !query) return;
          e.stopPropagation();
          onQuery("");
        }}
      />
      {query && (
        <button
          type="button"
          aria-label={pick(lang, "Xóa từ khóa", "Очистить поиск")}
          onClick={() => {
            onQuery("");
            input.current?.focus();
          }}
        >
          ×
        </button>
      )}
    </form>
  );
}
