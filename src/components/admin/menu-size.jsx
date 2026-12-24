"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { pick } from "@/lib/shared/i18n";

const SIZE_KEY = "russo.menu";
const DEFAULT_WIDTH = 244;
const MIN_WIDTH = 208;
const MAX_WIDTH = 420;
const MINI_WIDTH = 76;
// Dragged narrower than this, the menu folds to its icons.
const FOLD_BELOW = 150;
// Below 768px the menu is a drawer with a size of its own.
const DESKTOP = "(min-width: 768px)";

const clamp = (width) =>
  Math.round(
    Math.min(
      Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, window.innerWidth * 0.45)),
      Math.max(MIN_WIDTH, width),
    ),
  );

/** The width of the menu and whether it shows icons only, kept per browser. */
export function useMenuSize() {
  const [size, setSize] = useState({ width: DEFAULT_WIDTH, mini: false });
  const [desktop, setDesktop] = useState(false);

  useLayoutEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(SIZE_KEY));
      if (Number.isFinite(saved?.width))
        setSize({ width: clamp(saved.width), mini: !!saved.mini });
    } catch {
      /* Ignore storage errors. */
    }
    const query = window.matchMedia(DESKTOP);
    const sync = () => setDesktop(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  // On the root, because Masha stands beside the menu but outside of it.
  const shown = size.mini ? MINI_WIDTH : size.width;
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--menu-width", `${shown}px`);
    return () => root.style.removeProperty("--menu-width");
  }, [shown]);

  function save(next) {
    setSize(next);
    try {
      localStorage.setItem(SIZE_KEY, JSON.stringify(next));
    } catch {
      /* Ignore storage errors. */
    }
  }
  return { ...size, mini: desktop && size.mini, shown, setSize, save };
}

/** The edge of the menu: drag it, or use the arrow keys, to change the width. */
export function MenuEdge({ menu, lang }) {
  const { width, mini, shown, setSize, save } = menu;
  const [dragging, setDragging] = useState(false);
  const last = useRef(null);

  useEffect(() => {
    document.documentElement.classList.toggle("is-sizing-menu", dragging);
    return () => document.documentElement.classList.remove("is-sizing-menu");
  }, [dragging]);

  function end() {
    if (!dragging) return;
    setDragging(false);
    if (last.current) save(last.current);
    last.current = null;
  }
  function onKeyDown(e) {
    if (e.key === "ArrowLeft") {
      if (!mini)
        save(
          width <= MIN_WIDTH
            ? { width, mini: true }
            : { width: clamp(width - 16), mini },
        );
    } else if (e.key === "ArrowRight") {
      save(mini ? { width, mini: false } : { width: clamp(width + 16), mini });
    } else return;
    e.preventDefault();
  }
  const toggleLabel = mini
    ? pick(lang, "Mở rộng menu", "Развернуть меню")
    : pick(lang, "Thu gọn menu", "Свернуть меню");
  return (
    <>
      <div
        className="admin-menu-edge"
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label={pick(lang, "Độ rộng menu", "Ширина меню")}
        aria-valuemin={MINI_WIDTH}
        aria-valuemax={MAX_WIDTH}
        aria-valuenow={shown}
        title={pick(
          lang,
          "Kéo để chỉnh độ rộng, nhấp đúp để về mặc định",
          "Потяните, чтобы изменить ширину; двойной щелчок — сброс",
        )}
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          last.current =
            e.clientX < FOLD_BELOW
              ? { width, mini: true }
              : { width: clamp(e.clientX), mini: false };
          setSize(last.current);
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onDoubleClick={() => save({ width: DEFAULT_WIDTH, mini: false })}
        onKeyDown={onKeyDown}
      />
      <button
        type="button"
        className="admin-menu-fold"
        aria-expanded={!mini}
        aria-label={toggleLabel}
        title={toggleLabel}
        onClick={() => save({ width, mini: !mini })}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d={mini ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7"} />
        </svg>
      </button>
    </>
  );
}
