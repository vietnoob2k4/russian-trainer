"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { useRussoTheme } from "@/components/layout/theme-switch";
import { getBlogData, localizeBlogPost } from "@/lib/shared/blog-posts-ru";
import { pick } from "@/lib/shared/i18n";
import { BlogHeader } from "./blog-header";
import { BlogDateModal } from "./blog-calendar";
import {
  BlogCardEmblem,
  BlogCtaArtwork,
  BlogPhraseArtwork,
  BlogSpotlightArtwork,
  BlogStickyLeft,
  BlogStickyRight,
  categoryAccentColor,
  speakRussian,
} from "./blog-artwork";

const PAGE_SIZE = 12;

const DAILY_VOCAB = [
  {
    word: "у́тро",
    phonetic: "/u-tra/",
    level: "A1",
    posVi: "Danh từ (trung tính)",
    posRu: "Существительное (ср. р.)",
    meaningVi: "Buổi sáng",
    meaningRu: "Начало дня",
    example: "До́брое у́тро! — Chào buổi sáng!",
    exampleRu: "До́брое у́тро! Уда́чного дня!",
  },
  {
    word: "спаси́бо",
    phonetic: "/spa-si-ba/",
    level: "A1",
    posVi: "Thán từ",
    posRu: "Этикетная формула",
    meaningVi: "Cảm ơn",
    meaningRu: "Выражение благодарности",
    example: "Большо́е спаси́бо за по́мощь.",
    exampleRu: "Большо́е спаси́бо за по́мощь.",
  },
  {
    word: "кни́га",
    phonetic: "/kni-ga/",
    level: "A1",
    posVi: "Danh từ (cái)",
    posRu: "Существительное (ж. р.)",
    meaningVi: "Quyển sách",
    meaningRu: "Печатное издание",
    example: "Я чита́ю интере́сную кни́гу.",
    exampleRu: "Я чита́ю интере́сную кни́гу.",
  },
  {
    word: "вре́мя",
    phonetic: "/vrye-mya/",
    level: "A1",
    posVi: "Danh từ (trung tính)",
    posRu: "Существительное (ср. р.)",
    meaningVi: "Thời gian",
    meaningRu: "Длительность, период",
    example: "У меня́ есть свобо́дное вре́мя.",
    exampleRu: "У меня́ есть свобо́дное вре́мя.",
  },
  {
    word: "дру́жба",
    phonetic: "/druzh-ba/",
    level: "A2",
    posVi: "Danh từ (cái)",
    posRu: "Существительное (ж. р.)",
    meaningVi: "Tình bạn, hữu nghị",
    meaningRu: "Близкие отношения",
    example: "Кре́пкая дру́жба между лю́дьми.",
    exampleRu: "Кре́пкая дру́жба проверя́ется вре́менем.",
  },
  {
    word: "мечта́",
    phonetic: "/mech-ta/",
    level: "A2",
    posVi: "Danh từ (cái)",
    posRu: "Существительное (ж. р.)",
    meaningVi: "Ước mơ",
    meaningRu: "Заветное желание",
    example: "У ка́ждого есть своя́ мечта́.",
    exampleRu: "У ка́ждого есть своя́ мечта́.",
  },
  {
    word: "путеше́ствие",
    phonetic: "/pu-te-shes-tvi-ye/",
    level: "A2",
    posVi: "Danh từ (trung tính)",
    posRu: "Существительное (ср. р.)",
    meaningVi: "Chuyến du lịch, hành trình",
    meaningRu: "Поездка в новые места",
    example: "Мы плани́руем путеше́ствие в Москву́.",
    exampleRu: "Мы плани́руем путеше́ствие в Москву́.",
  },
  {
    word: "понима́ть",
    phonetic: "/pa-ni-mat/",
    level: "A2",
    posVi: "Động từ (НСВ)",
    posRu: "Глагол (НСВ)",
    meaningVi: "Hiểu, thấu hiểu",
    meaningRu: "Постигать смысл",
    example: "Я уже́ немного понима́ю по-ру́сски.",
    exampleRu: "Я уже́ немного понима́ю по-ру́сски.",
  },
  {
    word: "вдохнове́ние",
    phonetic: "/vdakh-na-vye-ni-ye/",
    level: "B1+",
    posVi: "Danh từ (trung tính)",
    posRu: "Существительное (ср. р.)",
    meaningVi: "Nguồn cảm hứng",
    meaningRu: "Творческий подъём",
    example: "Му́зыка даёт мне вдохнове́ние.",
    exampleRu: "Му́зыка даёт мне вдохнове́ние.",
  },
  {
    word: "уве́ренность",
    phonetic: "/u-vye-ren-nost/",
    level: "B1+",
    posVi: "Danh từ (cái)",
    posRu: "Существительное (ж. р.)",
    meaningVi: "Sự tự tin",
    meaningRu: "Твёрдость в себе",
    example: "Практика прино́сит уве́ренность.",
    exampleRu: "Ежедне́вная пра́ктика прино́сит уве́ренность.",
  },
  {
    word: "терпе́ние",
    phonetic: "/ter-pye-ni-ye/",
    level: "B1+",
    posVi: "Danh từ (trung tính)",
    posRu: "Существительное (ср. р.)",
    meaningVi: "Sự kiên nhẫn",
    meaningRu: "Спокойная настойчивость",
    example: "Терпе́ние и труд всё перетру́т.",
    exampleRu: "Терпе́ние и труд всё перетру́т.",
  },
  {
    word: "достиже́ние",
    phonetic: "/da-sti-zhe-ni-ye/",
    level: "B1+",
    posVi: "Danh từ (trung tính)",
    posRu: "Существительное (ср. р.)",
    meaningVi: "Thành tựu",
    meaningRu: "Успешный результат",
    example: "Ка́ждый шаг — это ма́ленькое достиже́ние.",
    exampleRu: "Ка́ждый шаг — это ма́ленькое достиже́ние.",
  },
];

export function BlogScreen({
  initialPosts = [],
  initialCounts = null,
  fromDb = false,
}) {
  const { user, lang } = useTrainer();
  const theme = useRussoTheme();
  const isXhcn = theme === "red-gold";
  const [activeTab, setActiveTab] = useState("articles");
  const [category, setCategory] = useState("all");
  const [levelFilter, setLevelFilter] = useState("all");
  const [vocabFilter, setVocabFilter] = useState("all");
  const [selectedDate, setSelectedDate] = useState(null);
  const [query, setQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const portalHref = user ? "/portal" : "/login";

  const primaryTabs = [
    { id: "articles", label: pick(lang, "Bài viết", "Статьи") },
    { id: "roadmap", label: pick(lang, "Lộ trình A1–C2", "Маршрут A1–C2") },
    { id: "tips", label: pick(lang, "Mẹo đọc chuẩn", "Шпаргалка") },
    { id: "vocab", label: pick(lang, "Từ mới", "Новые слова") },
  ];

  const vocabFilters = [
    { id: "all", label: pick(lang, "Tất cả (12)", "Все (12)") },
    { id: "A1", label: pick(lang, "A1 Cơ bản", "A1 Базовый") },
    { id: "A2", label: pick(lang, "A2 Giao tiếp", "A2 Общение") },
    { id: "B1+", label: pick(lang, "B1+ Diễn đạt", "B1+ Выражения") },
  ];

  const falseFriendsPreview = [
    [
      "В в",
      pick(lang, "/v/ như chữ V", "/в/ как кириллическая В"),
      pick(lang, "вода (nước)", "вода"),
    ],
    [
      "Н н",
      pick(lang, "/n/ như chữ N", "/н/ как кириллическая Н"),
      pick(lang, "ночь (đêm)", "ночь"),
    ],
    [
      "Р р",
      pick(lang, "/r/ rung lưỡi", "/р/ раскатистый"),
      pick(lang, "работа (công việc)", "работа"),
    ],
    [
      "С с",
      pick(lang, "/s/ như chữ S", "/с/ как кириллическая С"),
      pick(lang, "спасибо (cảm ơn)", "спасибо"),
    ],
    [
      "У у",
      pick(lang, "/u/ như chữ U", "/у/ как кириллическая У"),
      pick(lang, "утро (buổi sáng)", "утро"),
    ],
    [
      "Х х",
      pick(lang, "/kh/ khờ nhẹ", "/х/ глухой заднеязычный"),
      pick(lang, "хорошо (tốt)", "хорошо"),
    ],
  ];

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (
        hash === "roadmap" ||
        hash === "tips" ||
        hash === "vocab" ||
        hash === "articles"
      ) {
        setActiveTab(hash);
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    if (typeof window !== "undefined") {
      const nextHash = tabId === "articles" ? "" : `#${tabId}`;
      window.history.replaceState(null, "", nextHash || "/");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const {
    categories: blogCategories,
    posts: fallbackPosts,
    milestones: cefrMilestones,
    tips: quickTips,
  } = getBlogData(lang);

  const rawPosts = initialPosts.length ? initialPosts : fallbackPosts;
  const localizedPosts = rawPosts.map((post) => localizeBlogPost(post, lang));
  const featured = localizedPosts.find((p) => p.featured) || localizedPosts[0];

  const counts =
    initialCounts ||
    localizedPosts.reduce(
      (acc, item) => {
        acc.all = (acc.all || 0) + 1;
        acc[item.category] = (acc[item.category] || 0) + 1;
        return acc;
      },
      { all: 0 },
    );

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = localizedPosts.filter((post) => {
    const matchCategory = category === "all" || post.category === category;
    if (!matchCategory) return false;
    if (
      levelFilter !== "all" &&
      !String(post.level || "")
        .toUpperCase()
        .includes(levelFilter)
    ) {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      post.title.toLowerCase().includes(normalizedQuery) ||
      post.excerpt.toLowerCase().includes(normalizedQuery) ||
      post.previewRu.toLowerCase().includes(normalizedQuery) ||
      post.categoryLabel.toLowerCase().includes(normalizedQuery) ||
      String(post.level || "")
        .toLowerCase()
        .includes(normalizedQuery)
    );
  });

  const filteredVocab =
    vocabFilter === "all"
      ? DAILY_VOCAB
      : DAILY_VOCAB.filter((item) => item.level === vocabFilter);

  const showSpotlight =
    category === "all" &&
    levelFilter === "all" &&
    !normalizedQuery &&
    !!featured;
  const gridCandidates = showSpotlight
    ? filtered.filter((post) => post.slug !== featured.slug)
    : filtered;
  const shownGridPosts = gridCandidates.slice(0, visibleCount);
  const remaining = Math.max(0, gridCandidates.length - shownGridPosts.length);

  return (
    <div className="blog-shell">
      <BlogHeader activeTab={activeTab} onSelectTab={handleSelectTab} />

      <div className="blog-page-frame">
        <BlogStickyLeft
          isXhcn={isXhcn}
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
        />

        <main className="blog-main" id="main" tabIndex={-1}>
          <div
            className="blog-mobile-tabs"
            role="tablist"
            aria-label={pick(
              lang,
              "Chọn chuyên mục chính",
              "Выбор основного раздела",
            )}
          >
            {primaryTabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`blog-mobile-tab${selected ? " active" : ""}`}
                  onClick={() => handleSelectTab(tab.id)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div
            className="blog-tab-panel"
            key={activeTab}
            role="tabpanel"
            aria-label={
              primaryTabs.find((t) => t.id === activeTab)?.label ||
              pick(lang, "Bài viết", "Статьи")
            }
          >
            {activeTab === "articles" && (
              <>
                <section className="blog-hero">
                  <div className="blog-hero-copy">
                    <div className="blog-issue-ribbon">
                      <span className="blog-issue-mark" aria-hidden="true">
                        {isXhcn ? "★" : "●"}
                      </span>
                      <span>
                        {isXhcn
                          ? "ЖУРНАЛ РУССКОГО ЯЗЫКА · СТИЛЬ 1970-Х · A1–C2"
                          : pick(
                              lang,
                              "ЖУРНАЛ РУССКОГО ЯЗЫКА · SỐ ĐẶC BIỆT A1–C2",
                              "ЖУРНАЛ РУССКОГО ЯЗЫКА · СПЕЦВЫПУСК A1–C2",
                            )}
                      </span>
                    </div>
                    <h1>
                      {pick(
                        lang,
                        <>
                          Học tiếng Nga từ những trang viết{" "}
                          <em>gần gũi và rõ ràng.</em>
                        </>,
                        <>
                          Изучайте русский по заметкам{" "}
                          <em>ясным, живым и системным.</em>
                        </>,
                      )}
                    </h1>
                    <p className="blog-hero-lead">
                      {pick(
                        lang,
                        <>
                          Đọc miễn phí {localizedPosts.length} bài hướng dẫn
                          phát âm, bản chất 6 cách, thể động từ và mẫu câu giao
                          tiếp thực tế. Khi sẵn sàng làm bài tập tương tác, bấm
                          vào <strong>Cổng người học</strong> để đăng nhập và
                          lưu tiến độ của riêng bạn.
                        </>,
                        <>
                          Читайте бесплатно {localizedPosts.length} разборов
                          фонетики, логики шести падежей, видов глагола и живых
                          диалогов. Когда будете готовы к практике, откройте{" "}
                          <strong>Вход для учеников</strong>, чтобы решать тесты
                          и сохранять прогресс.
                        </>,
                      )}
                    </p>
                    <div className="blog-hero-actions">
                      <a className="primary" href="#articles-list">
                        {pick(
                          lang,
                          `Khám phá ${localizedPosts.length} bài viết ↓`,
                          `Открыть ${localizedPosts.length} статей ↓`,
                        )}
                      </a>
                      <Link className="secondary" href={portalHref}>
                        {user
                          ? pick(
                              lang,
                              "Mở Cổng người học →",
                              "Открыть портал →",
                            )
                          : pick(
                              lang,
                              "Đến Cổng người học (Đăng nhập) →",
                              "Перейти на портал (Вход) →",
                            )}
                      </Link>
                    </div>
                    <div className="blog-hero-metrics">
                      <div className="blog-metric">
                        <strong>
                          {isXhcn
                            ? `★ ${localizedPosts.length} Bài viết`
                            : pick(
                                lang,
                                `${localizedPosts.length} Bài viết`,
                                `${localizedPosts.length} Статей`,
                              )}
                        </strong>
                        <span>
                          {fromDb
                            ? pick(
                                lang,
                                "Lưu trữ trực tiếp MongoDB",
                                "Хранятся в базе MongoDB",
                              )
                            : pick(
                                lang,
                                "Từ chữ cái đến giao tiếp",
                                "От алфавита к свободному общению",
                              )}
                        </span>
                      </div>
                      <div className="blog-metric">
                        <strong>
                          {pick(lang, "Chuẩn A1–C2", "Уровни A1–C2")}
                        </strong>
                        <span>
                          {pick(
                            lang,
                            "Gắn lộ trình CEFR rõ ràng",
                            "С привязкой к шкале CEFR",
                          )}
                        </span>
                      </div>
                      <div className="blog-metric">
                        <strong>
                          {pick(lang, "100% Miễn phí", "Бесплатный доступ")}
                        </strong>
                        <span>
                          {pick(
                            lang,
                            "Đọc nhanh không cần đăng nhập",
                            "Чтение без регистрации",
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <aside
                    className="blog-hero-right"
                    aria-label={pick(
                      lang,
                      "Bài viết nổi bật và cụm từ hôm nay",
                      "Избранная статья и фраза дня",
                    )}
                  >
                    <div className="blog-phrase-box">
                      <BlogPhraseArtwork isXhcn={isXhcn} />
                      <div className="blog-phrase-head">
                        <span className="small-label">
                          {isXhcn
                            ? pick(
                                lang,
                                "★ ФРАЗА ДНЯ · BƯU THIẾP 70-x",
                                "★ ФРАЗА ДНЯ · ОТКРЫТКА 70-Х",
                              )
                            : pick(
                                lang,
                                "ФРАЗА ДНЯ · CỤM TỪ HÔM NAY",
                                "ФРАЗА ДНЯ",
                              )}
                        </span>
                        <button
                          type="button"
                          className="blog-phrase-audio-chip"
                          onClick={() =>
                            speakRussian("Терпение и труд всё перетрут.")
                          }
                          title={pick(
                            lang,
                            "Nghe phát âm tiếng Nga",
                            "Прослушать произношение",
                          )}
                        >
                          ♪ Ter-PE-ni-ye
                        </button>
                      </div>
                      <p className="blog-phrase-ru" lang="ru">
                        «Терпение и труд всё перетрут.»
                      </p>
                      <span className="blog-phrase-vi">
                        {pick(
                          lang,
                          "Kiên nhẫn và chăm chỉ sẽ vượt qua mọi khó khăn — có công mài sắt, có ngày nên kim.",
                          "Настойчивый и регулярный труд помогает преодолеть любые грамматические трудности.",
                        )}
                      </span>
                    </div>

                    {featured && (
                      <Link
                        className="blog-starter-card"
                        href={`/blog/${featured.slug}`}
                      >
                        <div>
                          <div className="blog-starter-meta">
                            <span className="badge">
                              {isXhcn
                                ? pick(lang, "★ BÀI MỞ ĐẦU", "★ ГЛАВНАЯ СТАТЬЯ")
                                : pick(lang, "BÀI MỞ ĐẦU", "ГЛАВНАЯ СТАТЬЯ")}
                            </span>
                            <span>
                              {featured.level} · {featured.readTime}
                            </span>
                          </div>
                          <h2>{featured.title}</h2>
                        </div>
                        <span className="blog-starter-arrow" aria-hidden="true">
                          →
                        </span>
                      </Link>
                    )}
                  </aside>
                </section>

                <section className="blog-section" id="articles-list">
                  <div className="blog-section-head">
                    <div>
                      <div className="eyebrow">
                        {isXhcn
                          ? pick(
                              lang,
                              `★ CHUYÊN MỤC TẠP CHÍ · ${localizedPosts.length} BÀI`,
                              `★ РУБРИКИ ЖУРНАЛА · ${localizedPosts.length}`,
                            )
                          : pick(
                              lang,
                              `CHUYÊN MỤC BÀI VIẾT · ${localizedPosts.length} BÀI`,
                              `РУБРИКИ БЛОГА · ${localizedPosts.length}`,
                            )}
                      </div>
                      <h2>
                        {pick(
                          lang,
                          "Tài liệu tự học chọn lọc",
                          "Избранные материалы для самообучения",
                        )}
                      </h2>
                    </div>
                    <label className="blog-search">
                      <span className="sr-only">
                        {pick(lang, "Tìm bài viết", "Поиск статей")}
                      </span>
                      <input
                        type="search"
                        placeholder={pick(
                          lang,
                          "Tìm bài viết, ví dụ… (vd: Cyrillic, Cách 2, Metro)",
                          "Поиск статей, примеров… (напр.: кириллица, падежи, метро)",
                        )}
                        value={query}
                        onChange={(e) => {
                          setQuery(e.target.value);
                          setVisibleCount(PAGE_SIZE);
                        }}
                      />
                    </label>
                  </div>

                  <div
                    className="blog-tabs"
                    role="tablist"
                    aria-label={pick(lang, "Lọc chuyên mục", "Фильтр рубрик")}
                  >
                    {blogCategories.map((item) => {
                      const count = counts[item.id] ?? 0;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={category === item.id}
                          className={
                            category === item.id ? "primary" : "secondary"
                          }
                          onClick={() => {
                            setCategory(item.id);
                            setVisibleCount(PAGE_SIZE);
                          }}
                        >
                          {item.label} ({count})
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="blog-tabs blog-level-tabs"
                    role="group"
                    aria-label={pick(
                      lang,
                      "Lọc theo trình độ",
                      "Фильтр по уровню",
                    )}
                  >
                    {["all", "A1", "A2", "B1", "B2", "C1"].map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        className={
                          levelFilter === lvl ? "primary" : "secondary"
                        }
                        aria-pressed={levelFilter === lvl}
                        onClick={() => {
                          setLevelFilter(lvl);
                          setVisibleCount(PAGE_SIZE);
                        }}
                      >
                        {lvl === "all"
                          ? pick(lang, "Mọi trình độ", "Все уровни")
                          : lvl}
                      </button>
                    ))}
                  </div>

                  <div
                    className="blog-category-panel"
                    key={`${category}-${levelFilter}`}
                  >
                    {filtered.length === 0 ? (
                      <div className="panel empty">
                        <h3>
                          {pick(
                            lang,
                            "Chưa tìm thấy bài viết phù hợp",
                            "Подходящих статей не найдено",
                          )}
                        </h3>
                        <p>
                          {pick(
                            lang,
                            "Hãy thử từ khóa khác hoặc chọn mục Tất cả.",
                            "Попробуйте другой запрос или выберите «Все статьи».",
                          )}
                        </p>
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => {
                            setCategory("all");
                            setLevelFilter("all");
                            setQuery("");
                            setVisibleCount(PAGE_SIZE);
                          }}
                        >
                          {pick(
                            lang,
                            "Xem tất cả bài viết",
                            "Показать все статьи",
                          )}
                        </button>
                      </div>
                    ) : (
                      <>
                        {showSpotlight && (
                          <article className="blog-spotlight">
                            <div className="blog-spotlight-visual">
                              <BlogSpotlightArtwork isXhcn={isXhcn} />
                            </div>
                            <div className="blog-spotlight-body">
                              <div className="blog-card-meta">
                                <span className="badge">
                                  {isXhcn
                                    ? `★ ${pick(lang, "NỔI BẬT", "ИЗБРАННОЕ")} · ${featured.categoryLabel}`
                                    : `${pick(lang, "NỔI BẬT", "ИЗБРАННОЕ")} · ${featured.categoryLabel}`}
                                </span>
                                <span>
                                  {featured.level} · {featured.readTime}
                                </span>
                              </div>
                              <h3>
                                <Link href={`/blog/${featured.slug}`}>
                                  {featured.title}
                                </Link>
                              </h3>
                              <p className="blog-card-excerpt">
                                {featured.excerpt}
                              </p>
                              <p className="blog-card-ru" lang="ru">
                                {featured.previewRu}
                              </p>
                              <div className="blog-card-foot">
                                <span className="tiny">{featured.date}</span>
                                <Link
                                  className="blog-read-link"
                                  href={`/blog/${featured.slug}`}
                                >
                                  {pick(
                                    lang,
                                    "Đọc bài mở đầu →",
                                    "Читать введение →",
                                  )}
                                </Link>
                              </div>
                            </div>
                          </article>
                        )}

                        <div className="blog-grid">
                          {shownGridPosts.map((post, idx) => (
                            <article
                              className="panel blog-card"
                              key={post.slug}
                            >
                              <span
                                className="blog-card-accent-top"
                                style={{
                                  background: isXhcn
                                    ? "linear-gradient(90deg, #b21822, #ffd24c)"
                                    : categoryAccentColor(post.category),
                                }}
                                aria-hidden="true"
                              />
                              <BlogCardEmblem
                                category={post.category}
                                index={idx}
                                isXhcn={isXhcn}
                              />
                              <div className="blog-card-meta">
                                <span className="badge">
                                  {post.categoryLabel}
                                </span>
                                <span>
                                  {post.level} · {post.readTime}
                                </span>
                              </div>
                              <h3>
                                <Link href={`/blog/${post.slug}`}>
                                  {post.title}
                                </Link>
                              </h3>
                              <p className="blog-card-excerpt">
                                {post.excerpt}
                              </p>
                              <p className="blog-card-ru" lang="ru">
                                {post.previewRu}
                              </p>
                              <div className="blog-card-foot">
                                <span className="tiny">{post.date}</span>
                                <Link
                                  className="blog-read-link"
                                  href={`/blog/${post.slug}`}
                                >
                                  {pick(
                                    lang,
                                    "Đọc chi tiết →",
                                    "Читать дальше →",
                                  )}
                                </Link>
                              </div>
                            </article>
                          ))}
                        </div>

                        {gridCandidates.length > PAGE_SIZE && (
                          <div className="result-actions blog-load-more">
                            <span className="tiny">
                              {pick(
                                lang,
                                `Đang hiển thị ${shownGridPosts.length} / ${gridCandidates.length} bài viết`,
                                `Показано ${shownGridPosts.length} из ${gridCandidates.length} статей`,
                              )}
                            </span>
                            {remaining > 0 ? (
                              <button
                                type="button"
                                className="secondary"
                                onClick={() =>
                                  setVisibleCount((prev) => prev + PAGE_SIZE)
                                }
                              >
                                {pick(
                                  lang,
                                  `Xem thêm ${Math.min(PAGE_SIZE, remaining)} bài viết`,
                                  `Показать ещё ${Math.min(PAGE_SIZE, remaining)}`,
                                )}
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="secondary"
                                onClick={() => setVisibleCount(PAGE_SIZE)}
                              >
                                {pick(
                                  lang,
                                  "Thu gọn danh sách",
                                  "Свернуть список",
                                )}
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </section>
              </>
            )}

            {activeTab === "roadmap" && (
              <>
                <section className="blog-tab-intro">
                  <div className="blog-issue-ribbon">
                    <span className="blog-issue-mark" aria-hidden="true">
                      {isXhcn ? "★" : "●"}
                    </span>
                    <span>
                      {isXhcn
                        ? pick(
                            lang,
                            "ПУТЬ К ЗНАНИЯМ · LỘ TRÌNH CHUẨN CHÂU ÂU",
                            "ПУТЬ К ЗНАНИЯМ · ШКАЛА УРОВНЕЙ CEFR",
                          )
                        : pick(
                            lang,
                            "LỘ TRÌNH CHUẨN CHÂU ÂU · CEFR A1–C2",
                            "ШКАЛА УРОВНЕЙ · CEFR A1–C2",
                          )}
                    </span>
                  </div>
                  <h1>
                    {pick(
                      lang,
                      <>
                        Lộ trình tự học từ <em>A1 đến C2</em> cùng Russo.
                      </>,
                      <>
                        Маршрут обучения от <em>A1 до C2</em> вместе с Russo.
                      </>,
                    )}
                  </h1>
                  <p className="blog-hero-lead">
                    {pick(
                      lang,
                      "Mỗi cấp độ có mục tiêu từ vựng, ngữ pháp và kỹ năng rõ ràng. Bạn có thể chọn bài viết nền tảng tương ứng hoặc vào thẳng Cổng người học để làm bài kiểm tra đầu vào.",
                      "На каждом уровне определены цели по лексике, грамматике и речи. Выберите вводную статью ниже или сразу пройдите тест на портале.",
                    )}
                  </p>
                  <div className="blog-hero-actions">
                    <Link className="primary" href={portalHref}>
                      {user
                        ? pick(lang, "Mở Cổng người học →", "Открыть портал →")
                        : pick(lang, "Vào làm bài đánh giá →", "Пройти тест →")}
                    </Link>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => handleSelectTab("articles")}
                    >
                      {pick(lang, "← Xem tất cả bài viết", "← Ко всем статьям")}
                    </button>
                  </div>
                </section>

                <section className="blog-section blog-roadmap-wrap">
                  <div className="blog-section-head">
                    <div>
                      <div className="eyebrow">
                        {isXhcn
                          ? pick(lang, "★ 6 CẤP ĐỘ CEFR", "★ 6 УРОВНЕЙ CEFR")
                          : pick(lang, "6 CẤP ĐỘ CEFR", "6 УРОВНЕЙ CEFR")}
                      </div>
                      <h2>
                        {pick(
                          lang,
                          "Bản đồ tiến bộ A1 → C2",
                          "Карта уровней A1 → C2",
                        )}
                      </h2>
                    </div>
                  </div>
                  <div className="blog-roadmap">
                    {cefrMilestones.map(([level, name, desc], idx) => (
                      <div
                        className={`blog-milestone${idx === 0 ? " highlight" : ""}`}
                        key={level}
                      >
                        <span className="blog-level-badge">
                          {isXhcn && idx === 0 ? `★ ${level}` : level}
                        </span>
                        <h3>{name}</h3>
                        <p>{desc}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="blog-section">
                  <div className="blog-section-head">
                    <div>
                      <div className="eyebrow">
                        {pick(
                          lang,
                          "BÀI ĐỌC ĐỀ XUẤT THEO LỘ TRÌNH",
                          "РЕКОМЕНДУЕМЫЕ МАТЕРИАЛЫ",
                        )}
                      </div>
                      <h2>
                        {pick(
                          lang,
                          "Bắt đầu từ những bài nền tảng",
                          "Начните с базовых статей",
                        )}
                      </h2>
                    </div>
                  </div>
                  <div className="blog-grid">
                    {localizedPosts
                      .filter(
                        (p) =>
                          p.category === "roadmap" ||
                          String(p.level || "").includes("A1"),
                      )
                      .slice(0, 6)
                      .map((post, idx) => (
                        <article className="panel blog-card" key={post.slug}>
                          <span
                            className="blog-card-accent-top"
                            style={{
                              background: isXhcn
                                ? "linear-gradient(90deg, #b21822, #ffd24c)"
                                : categoryAccentColor(post.category),
                            }}
                            aria-hidden="true"
                          />
                          <BlogCardEmblem
                            category={post.category}
                            index={idx}
                            isXhcn={isXhcn}
                          />
                          <div className="blog-card-meta">
                            <span className="badge">{post.categoryLabel}</span>
                            <span>
                              {post.level} · {post.readTime}
                            </span>
                          </div>
                          <h3>
                            <Link href={`/blog/${post.slug}`}>
                              {post.title}
                            </Link>
                          </h3>
                          <p className="blog-card-excerpt">{post.excerpt}</p>
                          <div className="blog-card-foot">
                            <span className="tiny">{post.date}</span>
                            <Link
                              className="blog-read-link"
                              href={`/blog/${post.slug}`}
                            >
                              {pick(lang, "Đọc chi tiết →", "Читать дальше →")}
                            </Link>
                          </div>
                        </article>
                      ))}
                  </div>
                </section>
              </>
            )}

            {activeTab === "tips" && (
              <>
                <section className="blog-tab-intro">
                  <div className="blog-issue-ribbon">
                    <span className="blog-issue-mark" aria-hidden="true">
                      {isXhcn ? "★" : "●"}
                    </span>
                    <span>
                      {isXhcn
                        ? pick(
                            lang,
                            "ПРАВИЛЬНОЕ ЧТЕНИЕ · MẸO ĐỌC & PHÁT ÂM CHUẨN",
                            "ПРАВИЛЬНОЕ ЧТЕНИЕ · ФОНЕТИЧЕСКИЕ ПОДСКАЗКИ",
                          )
                        : pick(
                            lang,
                            "GHI NHỚ NHANH · MẸO ĐỌC & PHÁT ÂM CHUẨN",
                            "БЫСТРЫЕ ЗАМЕТКИ · ЧТЕНИЕ И ПРОИЗНОШЕНИЕ",
                          )}
                    </span>
                  </div>
                  <h1>
                    {pick(
                      lang,
                      <>
                        3 quy tắc cốt lõi giúp <em>đọc &amp; nghe tự nhiên</em>{" "}
                        ngay từ tuần đầu.
                      </>,
                      <>
                        3 базовых правила для <em>естественного чтения</em> с
                        первой недели.
                      </>,
                    )}
                  </h1>
                  <p className="blog-hero-lead">
                    {pick(
                      lang,
                      "Nắm vững hiện tượng giảm âm Аканье, tránh bẫy 6 chữ cái “nhìn quen đọc khác” và luyện nghe trực tiếp bằng âm thanh mẫu ngay dưới đây.",
                      "Разберите правило редукции «аканье», запомните 6 букв-ловушек и прослушайте образцы произношения ниже.",
                    )}
                  </p>
                  <div className="blog-hero-actions">
                    <Link
                      className="primary"
                      href="/blog/bang-chu-cai-cyrillic-trong-20-phut"
                    >
                      {pick(
                        lang,
                        "Đọc bài Bảng chữ cái 20 phút →",
                        "Читать про кириллицу за 20 минут →",
                      )}
                    </Link>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => handleSelectTab("articles")}
                    >
                      {pick(lang, "← Quay lại Bài viết", "← Назад к статьям")}
                    </button>
                  </div>
                </section>

                <section className="blog-section">
                  <div className="eyebrow">
                    {isXhcn
                      ? pick(lang, "★ 3 MẸO CỐT LÕI", "★ 3 КЛЮЧЕВЫХ ПРАВИЛА")
                      : pick(lang, "3 MẸO CỐT LÕI", "3 КЛЮЧЕВЫХ ПРАВИЛА")}
                  </div>
                  <h2>
                    {pick(
                      lang,
                      "Ghi nhớ nhanh khi luyện đọc",
                      "Шпаргалка при чтении вслух",
                    )}
                  </h2>
                  <div className="blog-tips">
                    {quickTips.map(([title, body], idx) => (
                      <article className="panel blog-tip" key={title}>
                        <span className="blog-tip-num">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <h3>{title}</h3>
                        <p>{body}</p>
                      </article>
                    ))}
                  </div>
                </section>

                <section className="blog-section">
                  <div className="blog-section-head">
                    <div>
                      <div className="eyebrow">
                        {pick(
                          lang,
                          "BẢNG NHẮC NHANH CYRILLIC",
                          "БЫСТРАЯ ПРОВЕРКА КИРИЛЛИЦЫ",
                        )}
                      </div>
                      <h2>
                        {pick(
                          lang,
                          "6 chữ cái “đánh lừa thị giác” (bấm để nghe mẫu)",
                          "6 «ложных друзей» алфавита (нажмите, чтобы послушать)",
                        )}
                      </h2>
                    </div>
                  </div>
                  <div className="blog-flashcard-grid">
                    {falseFriendsPreview.map(([glyph, rule, example]) => (
                      <button
                        type="button"
                        className="blog-letter-card blog-letter-card-btn"
                        key={glyph}
                        onClick={() => speakRussian(example.split(" ")[0])}
                        title={pick(
                          lang,
                          "Nhấn để nghe phát âm tiếng Nga",
                          "Нажмите для озвучки",
                        )}
                      >
                        <div className="blog-glyph-box" lang="ru">
                          {glyph}
                        </div>
                        <div className="blog-letter-info">
                          <strong>{rule}</strong>
                          <span className="blog-letter-ex" lang="ru">
                            🔊 {example}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {activeTab === "vocab" && (
              <>
                <section className="blog-tab-intro">
                  <div className="blog-issue-ribbon">
                    <span className="blog-issue-mark" aria-hidden="true">
                      {isXhcn ? "★" : "●"}
                    </span>
                    <span>
                      {isXhcn
                        ? pick(
                            lang,
                            "СЛОВАРНЫЙ ЗАПАС · TỪ MỚI MỖI NGÀY",
                            "СЛОВАРНЫЙ ЗАПАС · СЛОВО ДНЯ",
                          )
                        : pick(
                            lang,
                            "TỪ VỰNG CHỌN LỌC · TỪ MỚI MỖI NGÀY",
                            "ИЗБРАННАЯ ЛЕКСИКА · СЛОВА ДНЯ",
                          )}
                    </span>
                  </div>
                  <h1>
                    {pick(
                      lang,
                      <>
                        Góc <em>từ mới tiếng Nga</em> có trọng âm và phát âm
                        chuẩn.
                      </>,
                      <>
                        Подборка <em>новых русских слов</em> с ударением и
                        озвучкой.
                      </>,
                    )}
                  </h1>
                  <p className="blog-hero-lead">
                    {pick(
                      lang,
                      "Mỗi thẻ từ kèm dấu trọng âm, phiên âm gợi ý, ví dụ ngữ cảnh và nút nghe trực tiếp để bạn nhẩm theo dễ dàng mỗi ngày.",
                      "Каждая карточка содержит ударение, подсказку по чтению, пример и кнопку озвучивания.",
                    )}
                  </p>
                  <div className="blog-hero-actions">
                    <Link className="primary" href={portalHref}>
                      {user
                        ? pick(lang, "Luyện từ vựng ngay →", "К тренировке →")
                        : pick(
                            lang,
                            "Vào Cổng người học luyện tập →",
                            "Войти на портал →",
                          )}
                    </Link>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => handleSelectTab("articles")}
                    >
                      {pick(lang, "← Quay lại Bài viết", "← Назад к статьям")}
                    </button>
                  </div>
                </section>

                <section className="blog-section">
                  <div className="blog-section-head">
                    <div>
                      <div className="eyebrow">
                        {isXhcn
                          ? pick(lang, "★ SỔ TAY TỪ MỚI", "★ СЛОВАРИК")
                          : pick(lang, "SỔ TAY TỪ MỚI", "СЛОВАРИК")}
                      </div>
                      <h2>
                        {pick(
                          lang,
                          "12 từ tiếng Nga hữu ích (bấm để nghe)",
                          "12 полезных русских слов (нажмите для озвучки)",
                        )}
                      </h2>
                    </div>
                  </div>

                  <div
                    className="blog-tabs"
                    role="tablist"
                    aria-label={pick(
                      lang,
                      "Lọc cấp độ từ mới",
                      "Фильтр по уровню",
                    )}
                  >
                    {vocabFilters.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={vocabFilter === item.id}
                        className={
                          vocabFilter === item.id ? "primary" : "secondary"
                        }
                        onClick={() => setVocabFilter(item.id)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div
                    className="blog-category-panel blog-vocab-grid"
                    key={vocabFilter}
                  >
                    {filteredVocab.map((item) => {
                      const exText =
                        lang === "ru" ? item.exampleRu : item.example;
                      return (
                        <article
                          className="panel blog-vocab-card"
                          key={item.word}
                        >
                          <div className="blog-card-meta">
                            <span className="badge">{item.level}</span>
                            <span>
                              {lang === "ru" ? item.posRu : item.posVi}
                            </span>
                          </div>
                          <div className="blog-vocab-head">
                            <div>
                              <h3 lang="ru">{item.word}</h3>
                              <span className="blog-vocab-phonetic">
                                {item.phonetic}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="blog-speak-chip"
                              onClick={() =>
                                speakRussian(item.word.replace(/\u0301/g, ""))
                              }
                              aria-label={pick(
                                lang,
                                `Nghe từ ${item.word}`,
                                `Послушать ${item.word}`,
                              )}
                            >
                              🔊 {pick(lang, "Nghe", "Звук")}
                            </button>
                          </div>
                          <p className="blog-vocab-meaning">
                            {lang === "ru" ? item.meaningRu : item.meaningVi}
                          </p>
                          <button
                            type="button"
                            className="blog-vocab-example"
                            onClick={() =>
                              speakRussian(
                                exText
                                  .split("—")[0]
                                  .replace(/\u0301/g, "")
                                  .trim(),
                              )
                            }
                            title={pick(
                              lang,
                              "Bấm để nghe câu ví dụ",
                              "Нажмите, чтобы послушать пример",
                            )}
                          >
                            <span lang="ru">{exText}</span>
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            <section className="coach-card blog-cta-banner">
              <BlogCtaArtwork isXhcn={isXhcn} />
              <div className="blog-cta-copy">
                <div className="eyebrow">
                  {isXhcn
                    ? pick(
                        lang,
                        "★ CỔNG NGƯỜI HỌC RUSSO · 1970s EDITION",
                        "★ УЧЕБНЫЙ ПОРТАЛ RUSSO · 1970s EDITION",
                      )
                    : pick(
                        lang,
                        "CỔNG NGƯỜI HỌC RUSSO",
                        "УЧЕБНЫЙ ПОРТАЛ RUSSO",
                      )}
                </div>
                <h2>
                  {pick(
                    lang,
                    "Đọc hiểu rồi, giờ bắt tay vào luyện tập thôi!",
                    "Теория изучена — пора переходить к практике!",
                  )}
                </h2>
                <p>
                  {pick(
                    lang,
                    "Đăng nhập vào Cổng người học để làm bài trắc nghiệm, nghe hiểu, luyện nói ghi âm và lưu lại lịch sử tiến bộ trên MongoDB.",
                    "Войдите на портал, чтобы решать тесты, слушать диалоги, записывать устную речь и сохранять историю результатов.",
                  )}
                </p>
              </div>
              <Link className="primary blog-cta-btn" href={portalHref}>
                {user
                  ? pick(lang, "Vào Cổng người học →", "В учебный портал →")
                  : pick(lang, "Mở Cổng người học →", "Войти на портал →")}
              </Link>
            </section>
          </div>
        </main>

        <BlogStickyRight
          isXhcn={isXhcn}
          portalHref={portalHref}
          user={user}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
        />
      </div>

      <BlogDateModal
        date={selectedDate}
        isXhcn={isXhcn}
        onClose={() => setSelectedDate(null)}
      />

      <footer className="blog-footer">
        <div className="blog-footer-inner">
          <span>
            {pick(
              lang,
              "С любовью к русскому языку · Russo Blog — Tự học tiếng Nga mỗi ngày",
              "С любовью к русскому языку · Блог Russo — практика каждый день",
            )}
          </span>
          <Link href={portalHref}>
            {pick(lang, "Cổng người học →", "Учебный портал →")}
          </Link>
        </div>
      </footer>
    </div>
  );
}
