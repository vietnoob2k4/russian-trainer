"use client";

import { useEffect, useRef, useState } from "react";
import { applyRussoTheme, useRussoTheme } from "@/lib/client/theme";
import { pick } from "@/lib/shared/i18n";
import { useTrainer } from "@/providers/trainer-provider";

const THEME_OPTIONS = [
  {
    id: "default",
    label: "Thường",
    labelRu: "Обычная",
    description: "Sáng ấm",
    descriptionRu: "тёплая светлая",
    symbol: null,
  },
  {
    id: "red-gold",
    label: "CCCP",
    labelRu: "СССР",
    description: "Liên Xô 70s",
    descriptionRu: "советские 70-е",
    symbol: "☭",
  },
  {
    id: "christmas",
    label: "Giáng sinh",
    labelRu: "Рождество",
    description: "Thông xanh & Tuyết",
    descriptionRu: "ёлка и снег",
    symbol: "🎄",
    image: "/images/menu-christmas.png",
  },
  {
    id: "tet",
    label: "Tết",
    labelRu: "Тет",
    description: "Mai vàng & Lễ hội",
    descriptionRu: "весна и удача",
    symbol: "🏮",
    image: "/images/menu-tet.png",
  },
  {
    id: "halloween",
    label: "Halloween",
    labelRu: "Хэллоуин",
    description: "Đêm bí ngô",
    descriptionRu: "тыквы и луна",
    symbol: "🎃",
    image: "/images/menu-halloween.png",
  },
  {
    id: "new-year",
    label: "Năm mới",
    labelRu: "Новый год",
    description: "Pháo hoa & 1/1",
    descriptionRu: "салют и полночь",
    symbol: "🎆",
    image: "/images/menu-new-year.png",
  },
  {
    id: "mid-autumn",
    label: "Trung thu",
    labelRu: "Середина осени",
    description: "Trăng rằm & Đèn sao",
    descriptionRu: "луна и фонарики",
    symbol: "🥮",
    image: "/images/menu-mid-autumn.png",
  },
];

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

  const lang = useTrainer()?.lang;
  const labelOf = (opt) => pick(lang, opt.label, opt.labelRu);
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
        aria-label={pick(
          lang,
          `Chọn chủ đề giao diện (đang chọn: ${current.label})`,
          `Выбрать тему оформления (сейчас: ${current.labelRu})`,
        )}
        onClick={() => setOpen((prev) => !prev)}
      >
        {current.image ? (
          <img
            src={current.image}
            alt=""
            className="theme-trigger-img"
            aria-hidden="true"
          />
        ) : current.symbol ? (
          <span className="theme-symbol" aria-hidden="true">
            {current.symbol}
          </span>
        ) : (
          <span className="theme-dot" aria-hidden="true" />
        )}
        <span className="theme-dropdown-text">
          {compact ? (
            <strong>{labelOf(current)}</strong>
          ) : (
            <>
              {pick(lang, "Chủ đề:", "Тема:")}{" "}
              <strong>{labelOf(current)}</strong>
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
          aria-label={pick(lang, "Chủ đề giao diện", "Тема оформления")}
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
                  {opt.image ? (
                    <img
                      src={opt.image}
                      alt=""
                      className="theme-option-img"
                      aria-hidden="true"
                    />
                  ) : opt.symbol ? (
                    <span className="theme-option-symbol" aria-hidden="true">
                      {opt.symbol}
                    </span>
                  ) : (
                    <span className="theme-option-circle" aria-hidden="true">
                      ○
                    </span>
                  )}
                  <span>
                    {labelOf(opt)}{" "}
                    <small className="theme-option-desc">
                      ({pick(lang, opt.description, opt.descriptionRu)})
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
