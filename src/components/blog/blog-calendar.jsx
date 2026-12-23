"use client";

import { useEffect, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";
import { speakRussian } from "./blog-artwork";

const WEEKDAYS_SHORT = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

const WEEKDAYS_INFO = [
  {
    ru: "воскресенье",
    phonetic: "/vas-kre-SYE-nye/",
    vi: "Chủ nhật",
  },
  {
    ru: "понедельник",
    phonetic: "/pa-ne-DYEL-nik/",
    vi: "Thứ Hai",
  },
  {
    ru: "вторник",
    phonetic: "/VTOR-nik/",
    vi: "Thứ Ba",
  },
  {
    ru: "среда",
    phonetic: "/sre-DA/",
    vi: "Thứ Tư",
  },
  {
    ru: "четверг",
    phonetic: "/chet-VERK/",
    vi: "Thứ Năm",
  },
  {
    ru: "пятница",
    phonetic: "/PYAT-nit-sa/",
    vi: "Thứ Sáu",
  },
  {
    ru: "суббота",
    phonetic: "/sub-BO-ta/",
    vi: "Thứ Bảy",
  },
];

const MONTHS_INFO = [
  { nom: "январь", gen: "января", nomPh: "/yan-VAR/", genPh: "/yan-va-RYA/" },
  { nom: "февраль", gen: "февраля", nomPh: "/fev-RAL/", genPh: "/fev-ra-LYA/" },
  { nom: "март", gen: "марта", nomPh: "/mart/", genPh: "/MAR-ta/" },
  { nom: "апрель", gen: "апреля", nomPh: "/ap-REL/", genPh: "/ap-RYE-lya/" },
  { nom: "май", gen: "мая", nomPh: "/may/", genPh: "/MA-ya/" },
  { nom: "июнь", gen: "июня", nomPh: "/i-YUN/", genPh: "/i-YU-nya/" },
  { nom: "июль", gen: "июля", nomPh: "/i-YUL/", genPh: "/i-YU-lya/" },
  { nom: "август", gen: "августа", nomPh: "/AV-gust/", genPh: "/AV-gus-ta/" },
  {
    nom: "сентябрь",
    gen: "сентября",
    nomPh: "/sen-TYABR/",
    genPh: "/sen-tyab-RYA/",
  },
  {
    nom: "октябрь",
    gen: "октября",
    nomPh: "/ak-TYABR/",
    genPh: "/ak-tyab-RYA/",
  },
  { nom: "ноябрь", gen: "ноября", nomPh: "/na-YABR/", genPh: "/na-yab-RYA/" },
  {
    nom: "декабрь",
    gen: "декабря",
    nomPh: "/de-KABR/",
    genPh: "/de-kab-RYA/",
  },
];

const ORDINALS_1_TO_19 = [
  ["первое", "PER-va-ye"],
  ["второе", "fta-RO-ye"],
  ["третье", "TRET-ye"],
  ["четвёртое", "chet-VYOR-ta-ye"],
  ["пятое", "PYA-ta-ye"],
  ["шестое", "shes-TO-ye"],
  ["седьмое", "sed-MO-ye"],
  ["восьмое", "vas-MO-ye"],
  ["девятое", "de-VYA-ta-ye"],
  ["десятое", "de-SYA-ta-ye"],
  ["одиннадцатое", "a-DI-nat-tsa-ta-ye"],
  ["двенадцатое", "dve-NAT-tsa-ta-ye"],
  ["тринадцатое", "tri-NAT-tsa-ta-ye"],
  ["четырнадцатое", "che-TYR-nat-tsa-ta-ye"],
  ["пятнадцатое", "pyat-NAT-tsa-ta-ye"],
  ["шестнадцатое", "shes-NAT-tsa-ta-ye"],
  ["семнадцатое", "sem-NAT-tsa-ta-ye"],
  ["восемнадцатое", "va-sem-NAT-tsa-ta-ye"],
  ["девятнадцатое", "de-vyat-NAT-tsa-ta-ye"],
];

function getOrdinalNeuter(day) {
  if (day >= 1 && day <= 19) return ORDINALS_1_TO_19[day - 1];
  if (day === 20) return ["двадцатое", "dvat-TSA-ta-ye"];
  if (day >= 21 && day <= 29) {
    const [unitRu, unitPh] = ORDINALS_1_TO_19[day - 21];
    return [`двадцать ${unitRu}`, `dvat-tsat ${unitPh}`];
  }
  if (day === 30) return ["тридцатое", "trit-TSA-ta-ye"];
  if (day === 31) return ["тридцать первое", "trit-tsat PER-va-ye"];
  return [String(day), String(day)];
}

export function formatRussianDateDetails(date) {
  const day = date.getDate();
  const monthIdx = date.getMonth();
  const year = date.getFullYear();
  const weekdayIdx = date.getDay();

  const weekday = WEEKDAYS_INFO[weekdayIdx];
  const month = MONTHS_INFO[monthIdx];
  const [ordinalRu, ordinalPh] = getOrdinalNeuter(day);
  const fullRu = `${ordinalRu} ${month.gen}`;
  const fullPhonetic = `/${ordinalPh} ${month.genPh.replace(/^\/|\/$/g, "")}/`;
  const speakText = `${weekday.ru}, ${fullRu}`;

  return {
    day,
    monthNumber: monthIdx + 1,
    year,
    weekday,
    month,
    ordinalRu,
    fullRu,
    fullPhonetic,
    speakText,
  };
}

function isSameDay(a, b) {
  return (
    a &&
    b &&
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Compact interactive Russian calendar for the right sticky column.
 */
export function BlogMiniCalendar({ isXhcn, selectedDate, onSelectDate }) {
  const { lang } = useTrainer();
  const [viewYear, setViewYear] = useState(2026);
  const [viewMonth, setViewMonth] = useState(11);
  const [today, setToday] = useState(null);

  useEffect(() => {
    const now = new Date();
    setToday(now);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  }, []);

  const firstWeekdayMon = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < firstWeekdayMon; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push(new Date(viewYear, viewMonth, d));
  }

  const monthMeta = MONTHS_INFO[viewMonth];
  const monthLabel =
    monthMeta.nom.charAt(0).toUpperCase() + monthMeta.nom.slice(1);

  const shiftMonth = (delta) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  return (
    <section
      className={`blog-mini-cal${isXhcn ? " is-xhcn" : ""}`}
      aria-label={pick(lang, "Lịch tiếng Nga", "Русский календарь")}
    >
      <div className="blog-cal-head">
        <button
          type="button"
          className="blog-cal-nav"
          onClick={() => shiftMonth(-1)}
          aria-label={pick(lang, "Tháng trước", "Предыдущий месяц")}
        >
          ‹
        </button>
        <div className="blog-cal-title">
          <strong lang="ru">{monthLabel}</strong>
          <span>{viewYear}</span>
        </div>
        <button
          type="button"
          className="blog-cal-nav"
          onClick={() => shiftMonth(1)}
          aria-label={pick(lang, "Tháng sau", "Следующий месяц")}
        >
          ›
        </button>
      </div>

      <div className="blog-cal-weekdays" aria-hidden="true">
        {WEEKDAYS_SHORT.map((wd) => (
          <span key={wd}>{wd}</span>
        ))}
      </div>

      <div className="blog-cal-grid">
        {cells.map((cellDate, idx) => {
          if (!cellDate) {
            return <span className="blog-cal-empty" key={`e-${idx}`} />;
          }
          const isToday = isSameDay(cellDate, today);
          const isSelected = isSameDay(cellDate, selectedDate);
          return (
            <button
              key={cellDate.getDate()}
              type="button"
              className={`blog-cal-day${isToday ? " is-today" : ""}${isSelected ? " is-selected" : ""}`}
              onClick={() => onSelectDate?.(cellDate)}
              title={pick(
                lang,
                `Xem cách đọc ngày ${cellDate.getDate()}/${viewMonth + 1}`,
                `Как читается ${cellDate.getDate()}.${viewMonth + 1}`,
              )}
            >
              {cellDate.getDate()}
            </button>
          );
        })}
      </div>

      <p className="blog-cal-hint">
        {pick(
          lang,
          "Bấm vào ngày bất kỳ để xem cách đọc tiếng Nga",
          "Нажмите на число, чтобы увидеть чтение",
        )}
      </p>
    </section>
  );
}

/**
 * Mini modal showing the selected date, its Russian name, and pronunciation guide.
 */
export function BlogDateModal({ date, isXhcn, onClose }) {
  const { lang } = useTrainer();

  useEffect(() => {
    if (!date) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [date, onClose]);

  if (!date) return null;
  const info = formatRussianDateDetails(date);
  const fullDisplay =
    info.fullRu.charAt(0).toUpperCase() + info.fullRu.slice(1);
  const weekdayDisplay =
    info.weekday.ru.charAt(0).toUpperCase() + info.weekday.ru.slice(1);

  return (
    <div
      className="blog-date-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className={`blog-date-modal${isXhcn ? " is-xhcn" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="blog-date-modal-title"
      >
        <div className="blog-date-modal-head">
          <div>
            <span className="blog-date-modal-eyebrow">
              {isXhcn
                ? pick(
                    lang,
                    "★ КАЛЕНДАРЬ 70-Х · ĐỌC NGÀY TIẾNG NGA",
                    "★ КАЛЕНДАРЬ 70-Х · ЧТЕНИЕ ДАТЫ",
                  )
                : pick(
                    lang,
                    "КАЛЕНДАРЬ · CÁCH ĐỌC NGÀY TIẾNG NGA",
                    "КАЛЕНДАРЬ · ЧТЕНИЕ ДАТЫ",
                  )}
            </span>
            <h3 id="blog-date-modal-title">
              {info.weekday.vi}, {info.day}/{info.monthNumber}/{info.year}
            </h3>
          </div>
          <button
            type="button"
            className="blog-date-close"
            onClick={onClose}
            aria-label={pick(lang, "Đóng hộp thoại", "Закрыть")}
          >
            ✕
          </button>
        </div>

        <div className="blog-date-rows">
          <div className="blog-date-row">
            <div className="blog-date-row-copy">
              <small>
                {pick(lang, "Tên thứ trong tiếng Nga", "День недели")}
              </small>
              <strong lang="ru">{weekdayDisplay}</strong>
              <span className="blog-date-phonetic">
                {info.weekday.phonetic} · {info.weekday.vi}
              </span>
            </div>
            <button
              type="button"
              className="blog-speak-chip"
              onClick={() => speakRussian(info.weekday.ru)}
            >
              🔊 {pick(lang, "Nghe thứ", "Звук")}
            </button>
          </div>

          <div className="blog-date-row is-highlight">
            <div className="blog-date-row-copy">
              <small>
                {pick(
                  lang,
                  "Đọc ngày & tháng tiếng Nga",
                  "Число и месяц по-русски",
                )}
              </small>
              <strong lang="ru">{fullDisplay}</strong>
              <span className="blog-date-phonetic">{info.fullPhonetic}</span>
            </div>
            <button
              type="button"
              className="blog-speak-chip"
              onClick={() => speakRussian(info.speakText)}
            >
              🔊 {pick(lang, "Nghe cả ngày", "Озвучить")}
            </button>
          </div>

          <div className="blog-date-row">
            <div className="blog-date-row-copy">
              <small>{pick(lang, "Tên tháng gốc", "Месяц (им. п.)")}</small>
              <strong lang="ru">{info.month.nom}</strong>
              <span className="blog-date-phonetic">
                {info.month.nomPh} ·{" "}
                {pick(
                  lang,
                  `Tháng ${info.monthNumber} (khi ghép ngày dùng «${info.month.gen}»)`,
                  `В датах используется форма «${info.month.gen}»`,
                )}
              </span>
            </div>
            <button
              type="button"
              className="blog-speak-chip"
              onClick={() => speakRussian(info.month.nom)}
            >
              🔊 {pick(lang, "Nghe tháng", "Звук")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
