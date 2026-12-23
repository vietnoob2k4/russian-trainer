"use client";

import { useEffect, useRef, useState } from "react";

const storageKey = "russo.theme";
const themeEventName = "russo-theme-change";

const THEME_OPTIONS = [
  {
    id: "default",
    label: "Thường",
    description: "Sáng ấm",
    symbol: null,
  },
  {
    id: "red-gold",
    label: "XHCN",
    description: "Liên Xô 70s",
    symbol: "☭",
  },
];

function normalizeTheme(value) {
  return value === "red-gold" ? "red-gold" : "default";
}

function readStoredTheme() {
  try {
    return normalizeTheme(localStorage.getItem(storageKey));
  } catch {
    return "default";
  }
}

export function applyRussoTheme(nextTheme) {
  const normalized = normalizeTheme(nextTheme);
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = normalized;
  }
  try {
    localStorage.setItem(storageKey, normalized);
  } catch {
    /* Optional preference storage. */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent(themeEventName, { detail: normalized }),
    );
  }
}

/**
 * Subscribes to the active Russo theme (`"default"` or `"red-gold"`).
 * Initializes to `"default"` on SSR and syncs from localStorage on mount.
 */
export function useRussoTheme() {
  const [theme, setTheme] = useState("default");

  useEffect(() => {
    const sync = () => {
      const stored = readStoredTheme();
      document.documentElement.dataset.theme = stored;
      setTheme(stored);
    };
    sync();

    const onStorage = (event) => {
      if (event.key === storageKey || event.key === null) sync();
    };
    const onThemeEvent = (event) => {
      setTheme(normalizeTheme(event.detail));
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener(themeEventName, onThemeEvent);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(themeEventName, onThemeEvent);
    };
  }, []);

  return theme;
}

/**
 * Theme selector dropdown switching between Normal (`Thường`) and 1970s Soviet (`XHCN`) themes.
 */
export function ThemeSwitch({ compact = false }) {
  const theme = useRussoTheme();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const current =
    THEME_OPTIONS.find((opt) => opt.id === theme) || THEME_OPTIONS[0];

  return (
    <div
      ref={rootRef}
      className={`theme-dropdown${compact ? " theme-dropdown-compact" : ""}`}
    >
      <button
        type="button"
        className="theme-dropdown-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Chọn chủ đề giao diện (đang chọn: ${current.label})`}
        onClick={() => setOpen((prev) => !prev)}
      >
        {current.symbol ? (
          <span className="theme-symbol" aria-hidden="true">
            {current.symbol}
          </span>
        ) : (
          <span className="theme-dot" aria-hidden="true" />
        )}
        <span className="theme-dropdown-text">
          {compact ? (
            <strong>{current.label}</strong>
          ) : (
            <>
              Chủ đề: <strong>{current.label}</strong>
            </>
          )}
        </span>
        <span className="theme-caret" aria-hidden="true">
          {open ? "▴" : "▾"}
        </span>
      </button>

      {open && (
        <div
          className="theme-dropdown-menu"
          role="listbox"
          aria-label="Chủ đề giao diện"
        >
          {THEME_OPTIONS.map((opt) => {
            const active = opt.id === theme;
            return (
              <button
                key={opt.id}
                type="button"
                role="option"
                aria-selected={active}
                className={`theme-dropdown-option${active ? " active" : ""}`}
                onClick={() => {
                  applyRussoTheme(opt.id);
                  setOpen(false);
                }}
              >
                <span className="theme-option-main">
                  {opt.symbol ? (
                    <span className="theme-option-symbol" aria-hidden="true">
                      {opt.symbol}
                    </span>
                  ) : (
                    <span className="theme-option-circle" aria-hidden="true">
                      ○
                    </span>
                  )}
                  <span>
                    {opt.label}{" "}
                    <small className="theme-option-desc">
                      ({opt.description})
                    </small>
                  </span>
                </span>
                {active && (
                  <span className="theme-option-check" aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
