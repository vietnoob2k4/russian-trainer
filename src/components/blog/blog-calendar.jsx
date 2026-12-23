"use client";

import { useEffect, useRef, useState } from "react";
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

const MONTH_PREPOSITIONAL = [
  ["в январе", "v yan-va-RYE"],
  ["в феврале", "f fev-ra-LYE"],
  ["в марте", "v MAR-tye"],
  ["в апреле", "v ap-RYE-lye"],
  ["в мае", "v MA-ye"],
  ["в июне", "v i-YU-nye"],
  ["в июле", "v i-YU-lye"],
  ["в августе", "v AV-gus-tye"],
  ["в сентябре", "f sen-tyab-RYE"],
  ["в октябре", "v ak-tyab-RYE"],
  ["в ноябре", "v na-yab-RYE"],
  ["в декабре", "v de-kab-RYE"],
];

const YEAR_ORDINALS_1_19 = [
  ["первый", "PYER-vyy"],
  ["второй", "fta-ROY"],
  ["третий", "TRYE-tiy"],
  ["четвёртый", "chet-VYOR-tyy"],
  ["пятый", "PYA-tyy"],
  ["шестой", "shes-TOY"],
  ["седьмой", "sed-MOY"],
  ["восьмой", "vas-MOY"],
  ["девятый", "de-VYA-tyy"],
  ["десятый", "de-SYA-tyy"],
  ["одиннадцатый", "a-DEE-nat-tsa-tyy"],
  ["двенадцатый", "dve-NAT-tsa-tyy"],
  ["тринадцатый", "tri-NAT-tsa-tyy"],
  ["четырнадцатый", "che-TYR-nat-tsa-tyy"],
  ["пятнадцатый", "pyat-NAT-tsa-tyy"],
  ["шестнадцатый", "shes-NAT-tsa-tyy"],
  ["семнадцатый", "sem-NAT-tsa-tyy"],
  ["восемнадцатый", "va-sem-NAT-tsa-tyy"],
  ["девятнадцатый", "de-vyat-NAT-tsa-tyy"],
];

// Index = tens digit (2..9)
const YEAR_TENS_CARDINAL = {
  2: ["двадцать", "DVAT-tsat"],
  3: ["тридцать", "TRID-tsat"],
  4: ["сорок", "SO-rak"],
  5: ["пятьдесят", "pyat-de-SYAT"],
  6: ["шестьдесят", "shes-de-SYAT"],
  7: ["семьдесят", "SYEM-de-syat"],
  8: ["восемьдесят", "VO-sem-de-syat"],
  9: ["девяносто", "de-vya-NO-sta"],
};
const YEAR_TENS_ORDINAL = {
  2: ["двадцатый", "dvat-TSA-tyy"],
  3: ["тридцатый", "trit-TSA-tyy"],
  4: ["сороковой", "sa-ra-ka-VOY"],
  5: ["пятидесятый", "pya-ti-de-SYA-tyy"],
  6: ["шестидесятый", "shes-ti-de-SYA-tyy"],
  7: ["семидесятый", "sye-mi-de-SYA-tyy"],
  8: ["восьмидесятый", "vas-mi-de-SYA-tyy"],
  9: ["девяностый", "de-vya-NO-styy"],
};

/**
 * Reads a year from 2000 to 2099 as a Russian ordinal (e.g. 2026 → «две тысячи двадцать шестой год»).
 * Other years fall back to plain digits.
 */
export function formatRussianYear(year) {
  if (!Number.isInteger(year) || year < 2000 || year > 2099) {
    return { ru: `${year} год`, phonetic: `${year} god` };
  }
  const yy = year - 2000;
  if (yy === 0) {
    return { ru: "двухтысячный год", phonetic: "dvukh-TY-syach-nyy god" };
  }
  const base = ["две тысячи", "dvye TY-sya-chi"];
  let tail;
  if (yy < 20) {
    tail = YEAR_ORDINALS_1_19[yy - 1];
  } else if (yy % 10 === 0) {
    tail = YEAR_TENS_ORDINAL[yy / 10];
  } else {
    const [tensRu, tensPh] = YEAR_TENS_CARDINAL[Math.floor(yy / 10)];
    const [unitRu, unitPh] = YEAR_ORDINALS_1_19[(yy % 10) - 1];
    tail = [`${tensRu} ${unitRu}`, `${tensPh} ${unitPh}`];
  }
  return {
    ru: `${base[0]} ${tail[0]} год`,
    phonetic: `${base[1]} ${tail[1]} god`,
  };
}

export function formatRussianMonthYear(monthIdx, year) {
  const month = MONTHS_INFO[monthIdx];
  const [prepRu, prepPh] = MONTH_PREPOSITIONAL[monthIdx];
  const yearInfo = formatRussianYear(year);
  return {
    month,
    monthNumber: monthIdx + 1,
    year,
    prepRu,
    prepPh,
    yearRu: yearInfo.ru,
    yearPhonetic: yearInfo.phonetic,
    speakText: `${month.nom}, ${yearInfo.ru}`,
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
 * Hovering or focusing any date shows a small speech-bubble ("comment") popover
 * with the date's Russian name and pronunciation.
 */
export function BlogMiniCalendar({ isXhcn, selectedDate, onSelectDate }) {
  const { lang } = useTrainer();
  const calRef = useRef(null);
  const closeTimerRef = useRef(null);
  const [viewYear, setViewYear] = useState(2026);
  const [viewMonth, setViewMonth] = useState(11);
  const [today, setToday] = useState(null);
  const [popover, setPopover] = useState(null);

  useEffect(() => {
    const now = new Date();
    setToday(now);
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    cancelClose();
    closeTimerRef.current = setTimeout(() => {
      setPopover(null);
    }, 170);
  };

  const computeAnchor = (el, placement) => {
    const calEl = calRef.current;
    let anchorY = 120;
    let anchorRight = 228;
    if (calEl && el) {
      const calRect = calEl.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      anchorY = Math.max(
        24,
        Math.min(
          calRect.height - 24,
          elRect.top - calRect.top + elRect.height / 2,
        ),
      );
      anchorRight =
        placement === "outside"
          ? calRect.width + 12
          : Math.max(24, calRect.width - (elRect.left - calRect.left) + 9);
    }
    return { anchorY, anchorRight };
  };

  const openForButton = (cellDate, buttonEl) => {
    cancelClose();
    setPopover({
      kind: "day",
      date: cellDate,
      ...computeAnchor(buttonEl, "beside"),
    });
  };

  const openForTitle = (titleEl) => {
    cancelClose();
    setPopover({ kind: "month", ...computeAnchor(titleEl, "outside") });
  };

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
    setPopover(null);
  };

  const activeInfo =
    popover?.kind === "day" ? formatRussianDateDetails(popover.date) : null;
  const monthInfo =
    popover?.kind === "month"
      ? formatRussianMonthYear(viewMonth, viewYear)
      : null;
  const fullDisplay = activeInfo
    ? activeInfo.fullRu.charAt(0).toUpperCase() + activeInfo.fullRu.slice(1)
    : "";
  const weekdayDisplay = activeInfo
    ? activeInfo.weekday.ru.charAt(0).toUpperCase() +
      activeInfo.weekday.ru.slice(1)
    : "";

  return (
    <section
      ref={calRef}
      className={`blog-mini-cal${isXhcn ? " is-xhcn" : ""}`}
      aria-label={pick(lang, "Lịch tiếng Nga", "Русский календарь")}
      onMouseLeave={scheduleClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") setPopover(null);
      }}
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
        <div
          className="blog-cal-title"
          tabIndex={0}
          onMouseEnter={(e) => openForTitle(e.currentTarget)}
          onFocus={(e) => openForTitle(e.currentTarget)}
          onClick={() =>
            speakRussian(formatRussianMonthYear(viewMonth, viewYear).speakText)
          }
        >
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
          const isSelected =
            isSameDay(cellDate, selectedDate) ||
            isSameDay(cellDate, popover?.date);
          return (
            <button
              key={cellDate.getDate()}
              type="button"
              className={`blog-cal-day${isToday ? " is-today" : ""}${isSelected ? " is-selected" : ""}`}
              onMouseEnter={(e) => openForButton(cellDate, e.currentTarget)}
              onFocus={(e) => openForButton(cellDate, e.currentTarget)}
              onClick={(e) => {
                openForButton(cellDate, e.currentTarget);
                speakRussian(formatRussianDateDetails(cellDate).speakText);
                onSelectDate?.(cellDate);
              }}
              aria-label={`${cellDate.getDate()} ${monthMeta.gen} ${viewYear}`}
            >
              {cellDate.getDate()}
            </button>
          );
        })}
      </div>

      <p className="blog-cal-hint">
        {pick(
          lang,
          "Di chuột vào ngày để xem tên & cách đọc",
          "Наведите на число, чтобы увидеть чтение",
        )}
      </p>

      {activeInfo && (
        <div
          className={`blog-cal-comment${isXhcn ? " is-xhcn" : ""}`}
          style={{
            top: `${popover.anchorY}px`,
            right: `${popover.anchorRight}px`,
          }}
          role="tooltip"
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
        >
          <div className="blog-cal-comment-top">
            <span>
              {activeInfo.weekday.vi} · {activeInfo.day}/
              {activeInfo.monthNumber}/{activeInfo.year}
            </span>
            <button
              type="button"
              className="blog-cal-comment-speak"
              onClick={() => speakRussian(activeInfo.speakText)}
              title={pick(lang, "Nghe cách đọc ngày", "Озвучить дату")}
            >
              🔊 {pick(lang, "Nghe", "Звук")}
            </button>
          </div>
          <strong className="blog-cal-comment-ru" lang="ru">
            {fullDisplay}
          </strong>
          <span className="blog-cal-comment-ph">{activeInfo.fullPhonetic}</span>
          <div className="blog-cal-comment-week">
            <span lang="ru">{weekdayDisplay}</span>
            <small>{activeInfo.weekday.phonetic}</small>
          </div>
        </div>
      )}

      {monthInfo && (
        <div
          className={`blog-cal-comment${isXhcn ? " is-xhcn" : ""}`}
          style={{
            top: `${popover.anchorY}px`,
            right: `${popover.anchorRight}px`,
          }}
          role="tooltip"
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
        >
          <div className="blog-cal-comment-top">
            <span>
              {pick(lang, "Tháng", "Месяц")} {monthInfo.monthNumber} ·{" "}
              {monthInfo.year}
            </span>
            <button
              type="button"
              className="blog-cal-comment-speak"
              onClick={() => speakRussian(monthInfo.speakText)}
              title={pick(lang, "Nghe tháng và năm", "Озвучить месяц и год")}
            >
              🔊 {pick(lang, "Nghe", "Звук")}
            </button>
          </div>
          <strong className="blog-cal-comment-ru" lang="ru">
            {monthInfo.month.nom.charAt(0).toUpperCase() +
              monthInfo.month.nom.slice(1)}
          </strong>
          <span className="blog-cal-comment-ph">{monthInfo.month.nomPh}</span>
          <div className="blog-cal-comment-week">
            <span lang="ru">{monthInfo.prepRu}</span>
            <small>{monthInfo.prepPh}</small>
          </div>
          <div className="blog-cal-comment-week">
            <span lang="ru">{monthInfo.yearRu}</span>
          </div>
          <span className="blog-cal-comment-ph">{monthInfo.yearPhonetic}</span>
        </div>
      )}
    </section>
  );
}
