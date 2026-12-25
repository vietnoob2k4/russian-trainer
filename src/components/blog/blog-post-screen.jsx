"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { TopbarScene } from "@/components/layout/topbar-scene";
import { useRussoTheme } from "@/lib/client/theme";
import { localizeBlogDocument } from "@/lib/shared/blog-meta";
import { pick } from "@/lib/shared/i18n";
import { isAdminWorkspaceUser, landingPathFor } from "@/lib/shared/permissions";
import { socialPath } from "@/lib/shared/social";
import { BlogHeader } from "./blog-header";
import { speakRussian } from "@/lib/client/speech";
import { BlogCtaArtwork } from "./blog-cta-artwork";
import { BlogMiniQuiz } from "./blog-mini-quiz";

export function BlogPostScreen({ post, related: initialRelated = [] }) {
  const { user, lang } = useTrainer();
  const theme = useRussoTheme();
  const isXhcn = theme === "red-gold";
  const [activeSection, setActiveSection] = useState(0);
  const hasWorkspace = isAdminWorkspaceUser(user);
  const portalHref = user ? landingPathFor(user) : "/login";
  const localized = localizeBlogDocument(post, lang);
  const related = initialRelated.map((item) =>
    localizeBlogDocument(item, lang),
  );

  useEffect(() => {
    const onScroll = () => {
      const headings = localized.sections.map((_, idx) =>
        document.getElementById(`section-${idx}`),
      );
      let current = 0;
      headings.forEach((el, idx) => {
        if (el && el.getBoundingClientRect().top <= 160) {
          current = idx;
        }
      });
      setActiveSection(current);
    };
    // Deep links (#section-N) arrive already scrolled.
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [localized.sections]);

  return (
    <div className="blog-shell">
      <BlogHeader showBackToBlog />

      <div className="blog-reader-shell" id="main" tabIndex={-1}>
        <aside
          className="blog-toc-sidebar"
          aria-label={pick(
            lang,
            "Mục lục và thực hành",
            "Оглавление и практика",
          )}
        >
          <div className="blog-toc-card">
            <div className="blog-toc-label">
              {isXhcn
                ? pick(lang, "★ MỤC LỤC BÀI VIẾT", "★ ОГЛАВЛЕНИЕ")
                : pick(lang, "MỤC LỤC BÀI VIẾT", "ОГЛАВЛЕНИЕ")}
            </div>
            <nav className="blog-toc-list">
              {localized.sections.map((section, idx) => (
                <a
                  key={section.heading}
                  href={`#section-${idx}`}
                  className={`blog-toc-item${activeSection === idx ? " active" : ""}`}
                >
                  {section.heading}
                </a>
              ))}
            </nav>
          </div>

          <div className="blog-mini-practice">
            {isXhcn && (
              <svg
                className="blog-mini-art-bg"
                viewBox="0 0 96 96"
                fill="none"
                aria-hidden="true"
              >
                <ellipse
                  cx="48"
                  cy="48"
                  rx="36"
                  ry="14"
                  transform="rotate(-25 48 48)"
                  stroke="#FFD24C"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                <polygon
                  points="48,14 54,32 73,32 58,43 63,61 48,50 33,61 38,43 23,32 42,32"
                  fill="#FFD24C"
                />
              </svg>
            )}
            <div className="eyebrow">
              {isXhcn
                ? pick(lang, "★ THỰC HÀNH NGAY", "★ К ПРАКТИКЕ")
                : pick(lang, "THỰC HÀNH NGAY", "К ПРАКТИКЕ")}
            </div>
            <h4>
              {pick(
                lang,
                "Kiểm tra phần vừa đọc tại Cổng người học",
                "Проверьте знания на портале",
              )}
            </h4>
            <p>
              {pick(
                lang,
                `Bộ câu hỏi chuẩn trình độ ${localized.level} có giải thích chi tiết bằng tiếng Việt.`,
                `Задания уровня ${localized.level} с подробным разбором на русском языке.`,
              )}
            </p>
            <Link className="blog-mini-btn" href={portalHref}>
              {hasWorkspace
                ? pick(lang, "Mở khu quản lý →", "Открыть управление →")
                : user
                  ? pick(lang, "Vào luyện tập →", "К упражнениям →")
                  : pick(
                      lang,
                      `Làm bài tập ${localized.level} →`,
                      `Тест уровня ${localized.level} →`,
                    )}
            </Link>
          </div>

          {isXhcn && (
            <div className="blog-stamp-card">
              <div className="blog-stamp-top">
                <span>ПОЧТА СССР · 1975</span>
                <span>★ 6 КОП.</span>
              </div>
              <div className="blog-stamp-body">
                <div className="blog-stamp-art" aria-hidden="true">
                  <svg width="28" height="28" viewBox="0 0 36 36" fill="none">
                    <path
                      d="M18 4C23 11 23 23 18 30C13 23 13 11 18 4Z"
                      fill="#FFD24C"
                    />
                    <path
                      d="M13 22L8 29L15 26M23 22L28 29L21 26"
                      fill="#FFD24C"
                    />
                    <circle cx="18" cy="14" r="2.5" fill="#B21822" />
                  </svg>
                </div>
                <div className="blog-stamp-text">
                  <strong>
                    {pick(
                      lang,
                      "Kỷ nguyên Vũ trụ 70-x",
                      "Космическая серия 70-х",
                    )}
                  </strong>
                  <span>
                    {pick(
                      lang,
                      "«Учиться, учиться и учиться!» — Học tập mở chân trời mới.",
                      "«Учиться, учиться и учиться!» — Знания открывают новые горизонты.",
                    )}
                  </span>
                </div>
              </div>
            </div>
          )}
        </aside>

        <main className="blog-article-column">
          <article className="panel blog-article">
            {isXhcn && (
              <div className="blog-issue-banner">
                <span>★ СЕРИЯ «ЗНАНИЕ — СИЛА» · ВЫПУСК 70-Х</span>
                <span>БУКВАРЬ RUSSO</span>
              </div>
            )}

            <div className="blog-card-meta">
              <span className="badge">
                {isXhcn
                  ? `★ ${localized.categoryLabel}`
                  : localized.categoryLabel}
              </span>
              <span>
                {pick(
                  lang,
                  `Trình độ ${localized.level}`,
                  `Уровень ${localized.level}`,
                )}{" "}
                · {localized.readTime} · {localized.date}
              </span>
            </div>

            <h1>{localized.title}</h1>
            <p className="blog-article-excerpt">{localized.excerpt}</p>
            <Link
              className="blog-share-link"
              href={socialPath({ share: post.slug })}
            >
              {pick(
                lang,
                "Chia sẻ lên Cộng đồng →",
                "Поделиться в сообществе →",
              )}
            </Link>

            <div className="blog-article-quote">
              <span lang="ru">«{localized.previewRu}»</span>
              <button
                type="button"
                className="blog-speak-chip"
                onClick={() => speakRussian(localized.previewRu)}
                title={pick(lang, "Nghe phát âm mẫu câu", "Прослушать фразу")}
              >
                {pick(lang, "🔊 Nghe mẫu câu", "🔊 Прослушать")}
              </button>
            </div>

            {localized.sections.map((section, idx) => (
              <section
                className="blog-article-section"
                id={`section-${idx}`}
                key={section.heading}
              >
                <h2>
                  {isXhcn && (
                    <span className="blog-section-star" aria-hidden="true">
                      ★{" "}
                    </span>
                  )}
                  {section.heading}
                </h2>
                {section.paragraphs.map((text, pIdx) => (
                  <p key={pIdx}>{text}</p>
                ))}
                {section.examples && (
                  <div className="blog-flashcard-grid">
                    {section.examples.map(([head, mid, tail]) => {
                      const compactGlyph = head.length <= 8;
                      return compactGlyph ? (
                        <div className="blog-letter-card" key={head}>
                          <div className="blog-glyph-box" lang="ru">
                            {head.replace(" / ", " ")}
                          </div>
                          <div className="blog-letter-info">
                            <strong>{mid}</strong>
                            <span className="blog-letter-ex" lang="ru">
                              {tail}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="blog-example-card" key={head}>
                          <strong className="blog-example-head" lang="ru">
                            {head}
                          </strong>
                          <span className="blog-example-mid">{mid}</span>
                          {tail && (
                            <small className="blog-example-tail" lang="ru">
                              {tail}
                            </small>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            ))}
          </article>

          <BlogMiniQuiz post={post} />

          <section className="coach-card blog-cta-banner">
            <BlogCtaArtwork isXhcn={isXhcn} />
            <div className="blog-cta-copy">
              <div className="eyebrow">
                {isXhcn
                  ? pick(lang, "★ THỰC HÀNH NGAY", "★ К ПРАКТИКЕ")
                  : pick(lang, "THỰC HÀNH NGAY", "К ПРАКТИКЕ")}
              </div>
              <h2>
                {pick(
                  lang,
                  "Kiểm tra lại phần vừa đọc trong Cổng người học",
                  "Закрепите прочитанное на учебном портале",
                )}
              </h2>
              <p>
                {pick(
                  lang,
                  `Đăng nhập vào Cổng người học để luyện bài 30–50 câu theo đúng trình độ ${localized.level} và xem giải thích chi tiết bằng tiếng Việt.`,
                  `Войдите на портал, чтобы пройти тест из 30–50 заданий уровня ${localized.level} и получить разбор полностью на русском языке.`,
                )}
              </p>
            </div>
            <div className="blog-cta-actions">
              <Link className="primary blog-cta-btn" href={portalHref}>
                {hasWorkspace
                  ? pick(lang, "Mở khu quản lý →", "Открыть управление →")
                  : user
                    ? pick(lang, "Ôn nhanh 10 câu →", "Мини-тест · 10 вопр. →")
                    : pick(
                        lang,
                        "Đăng nhập Cổng người học →",
                        "Войти на портал →",
                      )}
              </Link>
              {user && !hasWorkspace && (
                <Link className="secondary blog-cta-btn" href="/vocab">
                  {pick(lang, "Flashcard & Drill →", "Карточки и тренажёры →")}
                </Link>
              )}
            </div>
          </section>

          <section className="blog-related">
            <h2>{pick(lang, "Bài viết liên quan", "Похожие статьи")}</h2>
            <div className="blog-grid blog-grid-two">
              {related.map((item) => (
                <article className="panel blog-card" key={item.slug}>
                  <div className="blog-card-meta">
                    <span className="badge">{item.categoryLabel}</span>
                    <span>
                      {item.level} · {item.readTime}
                    </span>
                  </div>
                  <h3>
                    <Link href={`/blog/${item.slug}`}>{item.title}</Link>
                  </h3>
                  <p className="blog-card-excerpt">{item.excerpt}</p>
                  <Link className="blog-read-link" href={`/blog/${item.slug}`}>
                    {pick(lang, "Đọc chi tiết →", "Читать дальше →")}
                  </Link>
                </article>
              ))}
            </div>
          </section>
        </main>
      </div>

      <footer className="blog-footer">
        <TopbarScene theme={theme} />
        <div className="blog-footer-inner">
          <Link href="/">
            {pick(lang, "← Quay lại Blog tiếng Nga", "← Назад в блог")}
          </Link>
          <Link href={portalHref}>
            {hasWorkspace
              ? pick(lang, "Khu quản lý →", "Панель управления →")
              : pick(lang, "Cổng người học →", "Учебный портал →")}
          </Link>
        </div>
      </footer>
    </div>
  );
}
