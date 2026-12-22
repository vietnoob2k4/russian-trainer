"use client";

import { useEffect, useState } from "react";

const storageKey = "russo.theme";

export function ThemeSwitch() {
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
      className="theme-switch"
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
      <span className="theme-symbol" aria-hidden="true">
        ☭
      </span>
      <span className="theme-switch-label">Đỏ & vàng</span>
      <span className="theme-switch-track" aria-hidden="true">
        <span />
      </span>
    </button>
  );
}
