"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { useRussoTheme } from "@/lib/client/theme";
import { SEASONS, SeasonArt } from "@/components/ui/season-art";
import { speakRussian } from "@/lib/client/speech";
import { DAILY_VOCAB } from "@/lib/shared/blog-daily-vocab";
import { themeVocabFor } from "@/lib/shared/blog-theme-vocab";
import { pick } from "@/lib/shared/i18n";
import { isAdminWorkspaceUser } from "@/lib/shared/permissions";
import { BlogMiniCalendar } from "./blog-calendar";

const CATEGORY_COLORS = {
  pronunciation: "#c44638",
  grammar: "#287862",
  conversation: "#d9a126",
  roadmap: "#1d3031",
};

const CATEGORY_GLYPHS = {
  pronunciation: "Я",
  grammar: "П",
  conversation: "Д",
  roadmap: "Л",
};

export function categoryAccentColor(category) {
  return CATEGORY_COLORS[category] || "#c44638";
}

export function categoryWatermarkGlyph(category, index = 0) {
  const fallbacks = ["П", "Г", "Д", "Л", "Ё", "Я"];
  return CATEGORY_GLYPHS[category] || fallbacks[index % fallbacks.length];
}

/**
 * Decorative artwork inside the "Phrase of the Day" card, adapting between Normal and XHCN 70s modes.
 */
export function BlogPhraseArtwork({ isXhcn }) {
  if (isXhcn) {
    return (
      <svg
        className="blog-phrase-art blog-phrase-art-xhcn"
        viewBox="0 0 180 180"
        fill="none"
        aria-hidden="true"
      >
        <line
          x1="170"
          y1="10"
          x2="40"
          y2="175"
          stroke="#FFD24C"
          strokeWidth="5"
        />
        <line
          x1="185"
          y1="25"
          x2="65"
          y2="180"
          stroke="#FFD24C"
          strokeWidth="3"
        />
        <path
          d="M126 34C136 48 134 72 126 88C118 72 116 48 126 34Z"
          fill="#FFD24C"
        />
        <path d="M117 76L108 92L120 86M135 76L144 92L132 86" fill="#FFD24C" />
        <ellipse
          cx="118"
          cy="96"
          rx="56"
          ry="22"
          transform="rotate(-24 118 96)"
          stroke="#FFD24C"
          strokeWidth="2"
          strokeDasharray="5 4"
        />
      </svg>
    );
  }

  return (
    <svg
      className="blog-phrase-art"
      viewBox="0 0 160 160"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="80"
        cy="80"
        r="65"
        stroke="#E6BA5D"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      <path
        d="M55 110V68C55 52 80 35 80 35C80 35 105 52 105 68V110"
        stroke="#E6BA5D"
        strokeWidth="2"
      />
      <path d="M40 110H120" stroke="#E6BA5D" strokeWidth="2" />
    </svg>
  );
}

/**
 * Editorial illustration for the Spotlight featured article card.
 */
export function BlogSpotlightArtwork({ isXhcn }) {
  if (isXhcn) {
    return (
      <svg
        className="blog-spotlight-svg"
        viewBox="0 0 420 258"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="8"
          y="8"
          width="404"
          height="242"
          rx="10"
          stroke="#FFD24C"
          strokeWidth="2"
        />
        <rect
          x="14"
          y="14"
          width="392"
          height="230"
          rx="7"
          stroke="#FFD24C"
          strokeOpacity="0.4"
          strokeWidth="1"
        />
        <polygon
          points="14,205 14,155 240,14 295,14"
          fill="#FFD24C"
          fillOpacity="0.14"
        />
        <polygon
          points="14,230 14,212 318,14 345,14"
          fill="#FFD24C"
          fillOpacity="0.2"
        />
        <circle
          cx="235"
          cy="118"
          r="76"
          fill="#214B47"
          fillOpacity="0.55"
          stroke="#FFD24C"
          strokeWidth="1.5"
        />
        {/* Ostankino TV Tower */}
        <line
          x1="70"
          y1="26"
          x2="70"
          y2="206"
          stroke="#FFD24C"
          strokeWidth="2.5"
        />
        <polygon
          points="70,84 56,206 84,206"
          fill="#680910"
          stroke="#FFD24C"
          strokeWidth="1.8"
        />
        <rect x="61" y="96" width="18" height="10" rx="2" fill="#FFD24C" />
        <rect x="63" y="72" width="14" height="7" rx="2" fill="#FFD24C" />
        <path
          d="M54 44C46 52 46 64 54 72M86 44C94 52 94 64 86 72"
          stroke="#FFD24C"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Kremlin Spasskaya Tower + Star */}
        <polygon
          points="122,42 125,50 134,50 127,55 130,63 122,58 114,63 117,55 110,50 119,50"
          fill="#FFD24C"
        />
        <path
          d="M122 64L138 102H106L122 64Z"
          fill="#800D15"
          stroke="#FFD24C"
          strokeWidth="1.8"
        />
        <rect
          x="102"
          y="102"
          width="40"
          height="104"
          fill="#52060C"
          stroke="#FFD24C"
          strokeWidth="1.8"
        />
        <circle
          cx="122"
          cy="124"
          r="10"
          fill="#FFF8E7"
          stroke="#FFD24C"
          strokeWidth="2"
        />
        <path
          d="M122 118V124L126 127"
          stroke="#B21822"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        {/* Soyuz Rocket + Orbit */}
        <path
          d="M180 54C240 24 318 30 370 72"
          stroke="#FFD24C"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
        <g transform="translate(322,46) rotate(32)">
          <path d="M12 0C20 12 20 34 12 46C4 34 4 12 12 0Z" fill="#FFD24C" />
          <path d="M5 32L0 44L8 40M19 32L24 44L16 40" fill="#FFD24C" />
          <circle cx="12" cy="18" r="3.5" fill="#B21822" />
        </g>
        {/* Bukvar Open Book */}
        <path
          d="M168 156C168 144 212 138 236 150V200C212 188 168 194 168 206V156Z"
          fill="#FFF8E7"
          stroke="#FFD24C"
          strokeWidth="2"
        />
        <path
          d="M304 156C304 144 260 138 236 150V200C260 188 304 194 304 206V156Z"
          fill="#FFECC0"
          stroke="#FFD24C"
          strokeWidth="2"
        />
        <path d="M236 150V200" stroke="#B21822" strokeWidth="2.5" />
        {/* Cyrillic Tiles */}
        <rect
          x="184"
          y="48"
          width="64"
          height="70"
          rx="10"
          fill="#FFD24C"
          stroke="#FFF8E7"
          strokeWidth="2"
          transform="rotate(-7 184 48)"
        />
        <text
          x="199"
          y="96"
          fill="#800D15"
          fontFamily="Georgia, serif"
          fontSize="40"
          fontWeight="bold"
          transform="rotate(-7 199 96)"
        >
          Я
        </text>
        <rect
          x="246"
          y="72"
          width="56"
          height="62"
          rx="10"
          fill="#FFF8E7"
          stroke="#FFD24C"
          strokeWidth="2"
          transform="rotate(6 246 72)"
        />
        <text
          x="261"
          y="116"
          fill="#B21822"
          fontFamily="Georgia, serif"
          fontSize="32"
          fontWeight="bold"
          transform="rotate(6 261 116)"
        >
          Б
        </text>
        <circle
          cx="348"
          cy="156"
          r="28"
          fill="#B21822"
          stroke="#FFD24C"
          strokeWidth="2"
        />
        <text x="334" y="165" fill="#FFD24C" fontSize="26" fontWeight="bold">
          ☭
        </text>
        <rect x="22" y="208" width="376" height="24" rx="5" fill="#FFD24C" />
        <text
          x="210"
          y="224"
          textAnchor="middle"
          fill="#6D0911"
          fontSize="11"
          fontWeight="800"
          letterSpacing="2"
        >
          СССР · 1970-е · ЗНАНИЕ — СИЛА · БУКВАРЬ
        </text>
      </svg>
    );
  }

  return (
    <svg
      className="blog-spotlight-svg"
      viewBox="0 0 360 230"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="180" cy="115" r="92" fill="#FFFFFF" fillOpacity="0.74" />
      <circle cx="245" cy="68" r="32" fill="#E6BA5D" fillOpacity="0.28" />
      <path
        d="M90 185V130C90 108 118 88 118 88C118 88 146 108 146 130V185"
        fill="#1D3031"
      />
      <path
        d="M118 72V88"
        stroke="#1D3031"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="118" cy="70" r="4" fill="#E6BA5D" />
      <path
        d="M142 152C142 142 178 136 196 146V192C178 182 142 188 142 198V152Z"
        fill="#FFFFFF"
        stroke="#1D232A"
        strokeWidth="2"
      />
      <path
        d="M250 152C250 142 214 136 196 146V192C214 182 250 188 250 198V152Z"
        fill="#FAF7F2"
        stroke="#1D232A"
        strokeWidth="2"
      />
      <rect
        x="155"
        y="42"
        width="66"
        height="72"
        rx="14"
        fill="#C44638"
        transform="rotate(-8 155 42)"
      />
      <text
        x="171"
        y="90"
        fill="#FFFFFF"
        fontFamily="Georgia, serif"
        fontSize="38"
        fontWeight="bold"
        transform="rotate(-8 171 90)"
      >
        Я
      </text>
      <rect
        x="214"
        y="64"
        width="58"
        height="64"
        rx="14"
        fill="#FFFFFF"
        stroke="#1D232A"
        strokeWidth="2"
        transform="rotate(7 214 64)"
      />
      <text
        x="230"
        y="109"
        fill="#C44638"
        fontFamily="Georgia, serif"
        fontSize="32"
        fontWeight="bold"
        transform="rotate(7 230 109)"
      >
        Б
      </text>
      <rect x="256" y="122" width="46" height="46" rx="12" fill="#E6BA5D" />
      <text
        x="268"
        y="154"
        fill="#1D232A"
        fontFamily="Georgia, serif"
        fontSize="24"
        fontWeight="bold"
      >
        Ё
      </text>
      <path
        d="M70 186H295"
        stroke="#1D232A"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Corner watermark emblem inside each Bento article card.
 */
export function BlogCardEmblem({ category, index, isXhcn }) {
  if (!isXhcn) {
    return (
      <span className="blog-card-glyph" aria-hidden="true">
        {categoryWatermarkGlyph(category, index)}
      </span>
    );
  }

  if (category === "grammar" && index % 2 === 0) {
    return (
      <svg
        className="blog-card-emblem-svg"
        viewBox="0 0 66 66"
        fill="none"
        stroke="#B21822"
        strokeWidth="2"
        aria-hidden="true"
      >
        <ellipse cx="33" cy="33" rx="26" ry="10" transform="rotate(30 33 33)" />
        <ellipse
          cx="33"
          cy="33"
          rx="26"
          ry="10"
          transform="rotate(-30 33 33)"
        />
        <circle cx="33" cy="33" r="5" fill="#B21822" />
      </svg>
    );
  }

  if (category === "grammar") {
    return (
      <svg
        className="blog-card-emblem-svg"
        viewBox="0 0 66 66"
        fill="none"
        stroke="#B21822"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M46 12C48 26 38 40 24 46C22 32 32 18 46 12Z" fill="#B21822" />
        <path d="M26 34L14 38L22 44M36 44L32 56L26 48" fill="#B21822" />
        <circle cx="16" cy="18" r="3" fill="#B21822" />
      </svg>
    );
  }

  if (category === "conversation") {
    return (
      <svg
        className="blog-card-emblem-svg"
        viewBox="0 0 66 66"
        fill="#B21822"
        aria-hidden="true"
      >
        <circle
          cx="33"
          cy="33"
          r="27"
          fill="none"
          stroke="#B21822"
          strokeWidth="2.5"
        />
        <path d="M16 46L23 20L33 36L43 20L50 46H44L40 31L33 42L26 31L22 46H16Z" />
      </svg>
    );
  }

  return (
    <svg
      className="blog-card-emblem-svg"
      viewBox="0 0 66 66"
      fill="#B21822"
      aria-hidden="true"
    >
      <polygon points="33,6 39,24 58,24 43,35 48,53 33,42 18,53 23,35 8,24 27,24" />
    </svg>
  );
}

/**
 * Background artwork for the bottom CTA banner in XHCN 70s mode.
 */
export function BlogCtaArtwork({ isXhcn }) {
  if (!isXhcn) return null;
  return (
    <svg
      className="blog-cta-art"
      viewBox="0 0 220 170"
      fill="none"
      aria-hidden="true"
    >
      <polygon
        points="110,16 116,32 133,32 119,42 124,58 110,48 96,58 101,42 87,32 104,32"
        fill="#FFD24C"
      />
      <ellipse
        cx="110"
        cy="100"
        rx="78"
        ry="28"
        transform="rotate(-18 110 100)"
        stroke="#FFD24C"
        strokeWidth="2"
        strokeDasharray="6 4"
      />
      <path d="M110 56L122 158H98L110 56Z" stroke="#FFD24C" strokeWidth="2" />
      <text x="92" y="114" fill="#FFD24C" fontSize="34">
        ☭
      </text>
    </svg>
  );
}

/**
 * Left sticky side banner adapting between Normal Editorial and XHCN 1970s modes.
 */
export function BlogStickyLeft({
  isXhcn,
  activeTab = "articles",
  onSelectTab,
}) {
  const { user, lang } = useTrainer();
  const theme = useRussoTheme();
  const season = SEASONS[theme];
  const [wordIndex, setWordIndex] = useState(0);
  const vocabCount = DAILY_VOCAB.length + themeVocabFor(theme).words.length;

  useEffect(() => {
    if (DAILY_VOCAB.length <= 1) return;
    let prev = -1;
    try {
      prev = Number(sessionStorage.getItem("blog-left-word-idx") ?? -1);
    } catch {
      /* Ignore storage errors. */
    }
    let next = Math.floor(Math.random() * DAILY_VOCAB.length);
    if (next === prev) {
      next =
        (next + 1 + Math.floor(Math.random() * (DAILY_VOCAB.length - 1))) %
        DAILY_VOCAB.length;
    }
    setWordIndex(next);
    try {
      sessionStorage.setItem("blog-left-word-idx", String(next));
    } catch {
      /* Ignore storage errors. */
    }
  }, []);

  const dailyWord = DAILY_VOCAB[wordIndex] || DAILY_VOCAB[0];
  const wordMeaning = `${dailyWord.phonetic} · ${pick(lang, dailyWord.meaningVi, dailyWord.meaningRu)}`;
  const speakTitle = pick(
    lang,
    "Nhấn để nghe phát âm tiếng Nga",
    "Нажмите, чтобы прослушать",
  );
  const speakHint = pick(lang, "Nghe phát âm", "Озвучить");

  const handlePick = (tabId) => {
    onSelectTab?.(tabId);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (isXhcn) {
    return (
      <aside
        className="blog-side-rail is-left"
        aria-label={pick(
          lang,
          "Điều hướng nhanh tạp chí",
          "Быстрая навигация по журналу",
        )}
      >
        <div className="xhcn-left-banner">
          <div className="xhcn-crest" aria-hidden="true">
            ☭
          </div>
          <div className="xhcn-slogan">
            ★ ЖУРНАЛ 70-Х
            <br />
            {pick(lang, "HỌC TẬP SÁNG TẠO", "УЧЁБА И ТВОРЧЕСТВО")}
          </div>
          <button
            type="button"
            className={`xhcn-nav-btn${activeTab === "articles" ? " active" : ""}`}
            onClick={() => handlePick("articles")}
          >
            <span>{pick(lang, "Bài viết", "Статьи")}</span>
            <span aria-hidden="true">→</span>
          </button>
          <button
            type="button"
            className="xhcn-nav-btn"
            onClick={() => handlePick("community")}
          >
            <span>{pick(lang, "Cộng đồng", "Сообщество")}</span>
            <span aria-hidden="true">→</span>
          </button>
          <button
            type="button"
            className={`xhcn-nav-btn${activeTab === "roadmap" ? " active" : ""}`}
            onClick={() => handlePick("roadmap")}
          >
            <span>{pick(lang, "Lộ trình", "Маршрут")}</span>
            <span>A1–C2</span>
          </button>
          <button
            type="button"
            className={`xhcn-nav-btn${activeTab === "tips" ? " active" : ""}`}
            onClick={() => handlePick("tips")}
          >
            <span>{pick(lang, "Mẹo đọc", "Шпаргалка")}</span>
            <span>03</span>
          </button>
          <button
            type="button"
            className={`xhcn-nav-btn${activeTab === "vocab" ? " active" : ""}`}
            onClick={() => handlePick("vocab")}
          >
            <span>{pick(lang, "Từ mới", "Словарь")}</span>
            <span>{vocabCount}</span>
          </button>
          <button type="button" className="xhcn-nav-btn" onClick={scrollToTop}>
            <span>{pick(lang, "Đầu trang", "Наверх")}</span>
            <span aria-hidden="true">↑</span>
          </button>
        </div>

        <button
          type="button"
          className="xhcn-stamp-mini blog-pocket-phrase-btn"
          onClick={() => speakRussian(dailyWord.word)}
          title={speakTitle}
        >
          <small>
            {pick(lang, "TỪ MỚI", "СЛОВО ДНЯ")} · {dailyWord.level}
          </small>
          <strong lang="ru">{dailyWord.word}</strong>
          <span>{wordMeaning}</span>
          <span className="blog-rail-speak-hint" aria-hidden="true">
            🔊 {speakHint}
          </span>
        </button>

        <BlogFeedbackWidget isXhcn={isXhcn} user={user} />
      </aside>
    );
  }

  return (
    <aside
      className="blog-side-rail is-left"
      aria-label={pick(lang, "Điều hướng nhanh blog", "Быстрая навигация")}
    >
      {season && (
        <div className="blog-rail-season-card season-card" aria-hidden="true">
          <SeasonArt theme={theme} className="blog-rail-season-img" />
          <span className="blog-rail-season-label">
            {pick(lang, ...season.greeting)}
          </span>
        </div>
      )}
      <div className="blog-rail-card">
        <div className="blog-rail-title">
          {pick(lang, "Chuyên mục", "Разделы")}
        </div>
        <button
          type="button"
          className={`blog-rail-nav-item${activeTab === "articles" ? " active" : ""}`}
          onClick={() => handlePick("articles")}
        >
          <span>{pick(lang, "Bài viết", "Статьи")}</span>
          <span aria-hidden="true">→</span>
        </button>
        <button
          type="button"
          className="blog-rail-nav-item"
          onClick={() => handlePick("community")}
        >
          <span>{pick(lang, "Cộng đồng", "Сообщество")}</span>
          <span aria-hidden="true">→</span>
        </button>
        <button
          type="button"
          className={`blog-rail-nav-item${activeTab === "roadmap" ? " active" : ""}`}
          onClick={() => handlePick("roadmap")}
        >
          <span>{pick(lang, "Lộ trình", "Маршрут")}</span>
          <span>A1–C2</span>
        </button>
        <button
          type="button"
          className={`blog-rail-nav-item${activeTab === "tips" ? " active" : ""}`}
          onClick={() => handlePick("tips")}
        >
          <span>{pick(lang, "Mẹo đọc", "Шпаргалка")}</span>
          <span>03</span>
        </button>
        <button
          type="button"
          className={`blog-rail-nav-item${activeTab === "vocab" ? " active" : ""}`}
          onClick={() => handlePick("vocab")}
        >
          <span>{pick(lang, "Từ mới", "Словарь")}</span>
          <span>{vocabCount}</span>
        </button>
        <button
          type="button"
          className="blog-rail-nav-item"
          onClick={scrollToTop}
        >
          <span>{pick(lang, "Đầu trang", "Наверх")}</span>
          <span aria-hidden="true">↑</span>
        </button>
      </div>

      <button
        type="button"
        className="blog-rail-letter-widget blog-pocket-phrase-btn"
        onClick={() => speakRussian(dailyWord.word)}
        title={speakTitle}
      >
        <div className="blog-rail-title">
          {pick(lang, "Từ mới hôm nay", "Слово дня")} · {dailyWord.level}
        </div>
        <div className="blog-rail-word-big" lang="ru">
          {dailyWord.word}
        </div>
        <div className="blog-rail-letter-sub">{wordMeaning}</div>
        <div className="blog-rail-speak-hint" aria-hidden="true">
          🔊 {speakHint}
        </div>
      </button>

      <BlogFeedbackWidget isXhcn={isXhcn} user={user} />
    </aside>
  );
}

const FEEDBACK_CATEGORIES = [
  ["lesson", "Nội dung bài học", "Учебный материал"],
  ["feature", "Đề xuất tính năng", "Идея / функция"],
  ["bug", "Báo lỗi", "Сообщить об ошибке"],
  ["other", "Góp ý khác", "Другое"],
];

function BlogFeedbackWidget({ isXhcn, user }) {
  const { lang } = useTrainer();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState("lesson");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const formRef = useRef(null);

  // The rail scrolls on its own, so bring the whole form into sight.
  useEffect(() => {
    if (open) formRef.current?.scrollIntoView({ block: "nearest" });
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 3) {
      setError(
        pick(
          lang,
          "Vui lòng nhập tối thiểu 3 ký tự.",
          "Введите минимум 3 символа.",
        ),
      );
      return;
    }
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          message: trimmed,
          contact: user ? "" : contact.trim(),
          page: typeof window !== "undefined" ? window.location.pathname : "/",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error ||
            pick(
              lang,
              "Không gửi được góp ý. Hãy thử lại.",
              "Не удалось отправить отзыв. Попробуйте снова.",
            ),
        );
      }
      setSent(true);
      setMessage("");
      setContact("");
    } catch (err) {
      setError(
        err.message ||
          pick(
            lang,
            "Không gửi được góp ý. Hãy thử lại.",
            "Не удалось отправить отзыв. Попробуйте снова.",
          ),
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className={
        isXhcn
          ? "xhcn-feedback-card blog-feedback-card"
          : "blog-rail-card blog-feedback-card"
      }
    >
      <div className="blog-feedback-head">
        <div className={isXhcn ? "xhcn-feedback-title" : "blog-rail-title"}>
          {isXhcn
            ? pick(lang, "★ HÒM THƯ GÓP Ý", "★ ПОЧТА ОТЗЫВОВ")
            : pick(lang, "Góp ý & Đề xuất", "Отзыв и идеи")}
        </div>
        {open && (
          <button
            type="button"
            className="blog-feedback-close"
            onClick={() => {
              setOpen(false);
              setError("");
            }}
            aria-label={pick(lang, "Đóng góp ý", "Закрыть форму отзыва")}
          >
            ×
          </button>
        )}
      </div>

      {!open ? (
        <>
          <p className="blog-feedback-desc">
            {pick(
              lang,
              "Báo lỗi hoặc chia sẻ ý tưởng để Russo tốt hơn mỗi ngày.",
              "Сообщите об ошибке или предложите идею для улучшения.",
            )}
          </p>
          <button
            type="button"
            className={
              isXhcn ? "xhcn-feedback-trigger" : "blog-feedback-trigger"
            }
            onClick={() => {
              setOpen(true);
              setSent(false);
              setError("");
            }}
          >
            {pick(lang, "✉ Viết góp ý", "✉ Написать отзыв")}
          </button>
        </>
      ) : sent ? (
        <div className="blog-feedback-sent" role="status">
          <p>
            {pick(
              lang,
              "✓ Cảm ơn bạn! Góp ý đã được ghi nhận.",
              "✓ Спасибо! Ваш отзыв сохранён.",
            )}
          </p>
          <div className="blog-feedback-actions">
            <button
              type="button"
              className="blog-feedback-secondary"
              onClick={() => setSent(false)}
            >
              {pick(lang, "Gửi thêm", "Ещё")}
            </button>
            <button
              type="button"
              className="blog-feedback-secondary"
              onClick={() => {
                setOpen(false);
                setSent(false);
              }}
            >
              {pick(lang, "Đóng", "Закрыть")}
            </button>
          </div>
        </div>
      ) : (
        <form
          ref={formRef}
          className="blog-feedback-form"
          onSubmit={handleSubmit}
        >
          <select
            aria-label={pick(lang, "Loại góp ý", "Категория отзыва")}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {FEEDBACK_CATEGORIES.map(([key, vi, ru]) => (
              <option key={key} value={key}>
                {pick(lang, vi, ru)}
              </option>
            ))}
          </select>
          <textarea
            rows={3}
            required
            minLength={3}
            maxLength={1000}
            aria-label={pick(lang, "Nội dung góp ý", "Текст отзыва")}
            placeholder={pick(
              lang,
              "Nhập góp ý của bạn…",
              "Напишите ваш отзыв…",
            )}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          {user ? (
            <div className="blog-feedback-user">
              {pick(
                lang,
                `Gửi với tài khoản @${user.username}`,
                `От имени @${user.username}`,
              )}
            </div>
          ) : (
            <input
              type="text"
              maxLength={120}
              aria-label={pick(
                lang,
                "Tên hoặc liên hệ (không bắt buộc)",
                "Имя или контакт (необязательно)",
              )}
              placeholder={pick(
                lang,
                "Tên / Email (không bắt buộc)",
                "Имя / Email (необязательно)",
              )}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
            />
          )}
          {error && (
            <p className="blog-feedback-error" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={sending}
            className={
              isXhcn ? "xhcn-feedback-trigger" : "blog-feedback-submit"
            }
          >
            {sending
              ? pick(lang, "Đang gửi…", "Отправка…")
              : pick(lang, "Gửi góp ý", "Отправить")}
          </button>
        </form>
      )}
    </div>
  );
}

/**
 * Right sticky side banner adapting between Normal Editorial and XHCN 1970s modes.
 */
export function BlogStickyRight({
  isXhcn,
  portalHref,
  user,
  selectedDate,
  onSelectDate,
}) {
  const { lang } = useTrainer();
  const hasWorkspace = isAdminWorkspaceUser(user);
  const ctaText = hasWorkspace
    ? pick(lang, "Mở khu quản lý →", "Открыть управление →")
    : user
      ? pick(lang, "Vào luyện tập →", "К практике →")
      : pick(lang, "Luyện ngay →", "Начать сейчас →");

  if (isXhcn) {
    return (
      <aside
        className="blog-side-rail"
        aria-label={pick(
          lang,
          "Cổng luyện tập và cuốn lịch Nga",
          "Учебный портал и календарь",
        )}
      >
        <div className="xhcn-right-banner">
          <svg
            width="44"
            height="44"
            viewBox="0 0 48 48"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="24"
              cy="24"
              r="21"
              stroke="#FFD24C"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <path
              d="M24 8C29 16 29 28 24 36C19 28 19 16 24 8Z"
              fill="#FFD24C"
            />
            <path d="M18 28L12 36L20 32M30 28L36 36L28 32" fill="#FFD24C" />
            <circle cx="24" cy="18" r="2.5" fill="#B21822" />
          </svg>
          <div className="eyebrow">★ ВПЕРЁД! A1–C2</div>
          <h4>{pick(lang, "Cổng người học Russo", "Учебный портал Russo")}</h4>
          <p>
            {pick(
              lang,
              "Đề thi MongoDB, nghe phát âm & luyện nói chấm điểm AI.",
              "Тесты в MongoDB, аудирование и проверка речи с ИИ.",
            )}
          </p>
          <Link className="xhcn-cta-btn" href={portalHref}>
            {ctaText}
          </Link>
        </div>

        <BlogMiniCalendar
          isXhcn={isXhcn}
          selectedDate={selectedDate}
          onSelectDate={onSelectDate}
        />

        <button
          type="button"
          className="xhcn-stamp-mini blog-pocket-phrase-btn"
          onClick={() => speakRussian("Спасибо!")}
          title={pick(
            lang,
            "Nhấn để nghe phát âm tiếng Nga",
            "Нажмите, чтобы прослушать",
          )}
        >
          <small>ЗНАНИЕ — СИЛА</small>
          <strong lang="ru">«Спасибо!»</strong>
          <span>
            {pick(
              lang,
              "Spa-SI-ba · Cảm ơn bạn rất nhiều.",
              "Спа-СИ-бо · Вежливая благодарность.",
            )}
          </span>
        </button>
      </aside>
    );
  }

  return (
    <aside
      className="blog-side-rail"
      aria-label={pick(
        lang,
        "Cổng luyện tập và cuốn lịch Nga",
        "Учебный портал и календарь",
      )}
    >
      <div className="blog-rail-dark-banner">
        <div className="eyebrow">
          {pick(lang, "LUYỆN TẬP A1–C2", "ПРАКТИКА A1–C2")}
        </div>
        <h4>{pick(lang, "Cổng người học Russo", "Учебный портал Russo")}</h4>
        <p>
          {pick(
            lang,
            "Đề thi MongoDB, nghe phát âm & luyện nói chấm điểm AI.",
            "Тесты в MongoDB, аудирование и проверка речи с ИИ.",
          )}
        </p>
        <Link className="blog-rail-cta-pill" href={portalHref}>
          {hasWorkspace
            ? pick(lang, "Mở khu quản lý →", "Открыть управление →")
            : user
              ? pick(lang, "Vào bài tập →", "К заданиям →")
              : pick(lang, "Làm bài ngay →", "Начать тест →")}
        </Link>
      </div>

      <BlogMiniCalendar
        isXhcn={isXhcn}
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
      />

      <button
        type="button"
        className="blog-rail-card blog-pocket-phrase-btn"
        onClick={() => speakRussian("Спасибо!")}
        title={pick(
          lang,
          "Nhấn để nghe phát âm tiếng Nga",
          "Нажмите, чтобы прослушать",
        )}
      >
        <div className="blog-rail-title">
          {pick(lang, "Mẫu câu bỏ túi", "Фраза дня")}
        </div>
        <div className="blog-pocket-ru" lang="ru">
          «Спасибо!»
        </div>
        <div className="blog-rail-letter-sub">
          {pick(
            lang,
            "Spa-SI-ba · Cảm ơn bạn rất nhiều.",
            "Спа-СИ-бо · Вежливая благодарность.",
          )}
        </div>
      </button>
    </aside>
  );
}
