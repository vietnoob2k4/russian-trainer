"use client";

import { useEffect, useState } from "react";

const storageKey = "russo.theme";

export function ThemeSwitch({ compact = false }) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    function restore() {
      try {
        const active = localStorage.getItem(storageKey) === "red-gold";
        document.documentElement.dataset.theme = active
          ? "red-gold"
          : "default";
        setEnabled(active);
      } catch {
        // The switch still works when browser storage is unavailable.
      }
    }
    restore();
    const sync = (event) => {
      if (event.key === storageKey || event.key === null) restore();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label="Giao diện đỏ vàng búa liềm"
      className={`theme-switch${compact ? " theme-switch-compact" : ""}`}
      title={
        enabled
          ? "Chuyển về giao diện mặc định"
          : "Bật giao diện đỏ vàng búa liềm"
      }
      onClick={() => {
        const next = !enabled;
        setEnabled(next);
        document.documentElement.dataset.theme = next ? "red-gold" : "default";
        try {
          localStorage.setItem(storageKey, next ? "red-gold" : "default");
        } catch {
          /* Optional preference storage. */
        }
      }}
    >
      {compact ? (
        <svg
          width="26"
          height="26"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
        </svg>
      ) : (
        <>
          <span className="theme-symbol" aria-hidden="true">
            ☭
          </span>
          <span className="theme-switch-label">Đỏ & vàng</span>
          <span className="theme-switch-track" aria-hidden="true">
            <span />
          </span>
        </>
      )}
    </button>
  );
}
