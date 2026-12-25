"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useRussoTheme } from "@/lib/client/theme";
import { pick } from "@/lib/shared/i18n";
import { speakRussian } from "@/lib/client/speech";
import {
  BlogMiniCalendar,
  formatRussianDateDetails,
} from "@/components/blog/blog-calendar";

const pad2 = (n) => String(n).padStart(2, "0");
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function formatHeaderDate(date, lang) {
  if (!date) return "";
  const info = formatRussianDateDetails(date);
  const dd = pad2(info.day);
  const mm = pad2(info.monthNumber);
  const yyyy = info.year;
  if (lang === "ru") {
    return `${capitalize(info.weekday.ru)}, ${dd}.${mm}.${yyyy}`;
  }
  return `${info.weekday.vi}, ${dd}/${mm}/${yyyy}`;
}

function formatCompactDate(date) {
  if (!date) return "";
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}`;
}

/**
 * Date pill in the authenticated header showing weekday, day, month and year.
 * Clicking toggles a Russian interactive calendar popover.
 */
export function HeaderCalendar() {
  const { user, lang } = useTrainer();
  const theme = useRussoTheme();
  const isXhcn = theme === "red-gold";
  const [open, setOpen] = useState(false);
  const [today, setToday] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const root = useRef(null);
  const trigger = useRef(null);
  const panelId = useId();

  useEffect(() => {
    const syncToday = () => {
      const now = new Date();
      setToday(now);
      setSelectedDate((prev) => prev || now);
    };
    syncToday();
    const timer = setInterval(syncToday, 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const activeDate = selectedDate || today;
  const fullLabel = formatHeaderDate(today, lang);
  const shortLabel = formatCompactDate(today);
  const activeDetails = activeDate
    ? formatRussianDateDetails(activeDate)
    : null;

  return (
    <div ref={root} className="header-popover header-calendar">
      <button
        ref={trigger}
        type="button"
        className={`header-date-trigger${open ? " open" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={
          fullLabel
            ? pick(
                lang,
                `Hôm nay: ${fullLabel}. Nhấn để mở lịch`,
                `Сегодня: ${fullLabel}. Нажмите, чтобы открыть календарь`,
              )
            : pick(lang, "Mở lịch", "Открыть календарь")
        }
        title={pick(
          lang,
          "Xem lịch & cách đọc ngày tiếng Nga",
          "Открыть календарь",
        )}
        onClick={() => setOpen((prev) => !prev)}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4.5" width="18" height="16.5" rx="2.5" />
          <line x1="3" y1="9.5" x2="21" y2="9.5" />
          <line x1="8" y1="2.5" x2="8" y2="6" />
          <line x1="16" y1="2.5" x2="16" y2="6" />
        </svg>
        <span className="header-date-full">{fullLabel || "\u00a0"}</span>
        <span className="header-date-short" aria-hidden="true">
          {shortLabel || "\u00a0"}
        </span>
      </button>

      {open && (
        <section
          id={panelId}
          className="header-popover-panel header-calendar-panel"
          role="dialog"
          aria-label={pick(lang, "Lịch ngày tháng năm", "Календарь")}
        >
          <div className="header-popover-head">
            <h2>{fullLabel || pick(lang, "Lịch", "Календарь")}</h2>
            {today && (
              <button type="button" onClick={() => setSelectedDate(new Date())}>
                {pick(lang, "Hôm nay", "Сегодня")}
              </button>
            )}
          </div>
          <div className="header-calendar-body">
            <BlogMiniCalendar
              isXhcn={isXhcn}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
            />
            {activeDetails && (
              <div className="header-calendar-readout">
                <div className="header-calendar-readout-text">
                  <strong lang="ru">
                    {capitalize(activeDetails.weekday.ru)},{" "}
                    {activeDetails.fullRu} {activeDetails.year}
                  </strong>
                  <span>
                    {activeDetails.weekday.vi} · {pad2(activeDetails.day)}/
                    {pad2(activeDetails.monthNumber)}/{activeDetails.year} ·{" "}
                    {activeDetails.fullPhonetic}
                  </span>
                </div>
                <button
                  type="button"
                  className="blog-cal-comment-speak"
                  onClick={() => speakRussian(activeDetails.speakText)}
                  title={pick(
                    lang,
                    "Nghe cách đọc ngày tiếng Nga",
                    "Озвучить дату по-русски",
                  )}
                >
                  🔊 {pick(lang, "Nghe", "Звук")}
                </button>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
