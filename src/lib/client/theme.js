"use client";

import { useEffect, useState } from "react";

const storageKey = "russo.theme";
const themeEventName = "russo-theme-change";

const VALID_THEMES = new Set([
  "default",
  "red-gold",
  "christmas",
  "tet",
  "halloween",
  "new-year",
  "mid-autumn",
]);

export function normalizeTheme(value) {
  return VALID_THEMES.has(value) ? value : "default";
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
 * Subscribes to the active Russo theme (`"default"`, `"red-gold"`, `"christmas"`,
 * `"tet"`, or `"halloween"`).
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
