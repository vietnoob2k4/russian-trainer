"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { useRussoTheme } from "@/components/layout/theme-switch";
import { blogPosts } from "@/lib/shared/blog-posts";
import { BlogHeader } from "./blog-header";
import { BlogCtaArtwork, speakRussian } from "./blog-artwork";

export function BlogPostScreen({ post }) {
  const { user } = useTrainer();
  const theme = useRussoTheme();
  const isXhcn = theme === "red-gold";
  const [activeSection, setActiveSection] = useState(0);
  const portalHref = user ? "/portal" : "/login";
  const related = blogPosts.filter((p) => p.slug !== post.slug).slice(0, 2);

  useEffect(() => {
    const onScroll = () => {
      const headings = post.sections.map((_, idx) =>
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
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [post.sections]);

  return (
    <div className="blog-shell">
      <BlogHeader showBackToBlog />

      <div className="blog-reader-shell" id="main" tabIndex={-1}>
        <aside className="blog-toc-sidebar" aria-label="Mục lục và thực hành">
          <div className="blog-toc-card">
            <div className="blog-toc-label">
              {isXhcn ? "★ MỤC LỤC BÀI VIẾT" : "MỤC LỤC BÀI VIẾT"}
            </div>
            <nav className="blog-toc-list">
              {post.sections.map((section, idx) => (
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
              {isXhcn ? "★ THỰC HÀNH NGAY" : "THỰC HÀNH NGAY"}
            </div>
            <h4>Kiểm tra phần vừa đọc tại Cổng người học</h4>
            <p>
              Bộ câu hỏi chuẩn trình độ {post.level} có giải thích chi tiết bằng
              tiếng Việt.
            </p>
            <Link className="blog-mini-btn" href={portalHref}>
              {user ? "Vào luyện tập →" : `Làm bài tập ${post.level} →`}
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
                  <strong>Kỷ nguyên Vũ trụ 70-x</strong>
                  <span>
                    «Учиться, учиться и учиться!» — Học tập mở chân trời mới.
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
                {isXhcn ? `★ ${post.categoryLabel}` : post.categoryLabel}
              </span>
              <span>
                Trình độ {post.level} · {post.readTime} · {post.date}
              </span>
            </div>

            <h1>{post.title}</h1>
            <p className="blog-article-excerpt">{post.excerpt}</p>

            <div className="blog-article-quote">
              <span lang="ru">«{post.previewRu}»</span>
              <button
                type="button"
                className="blog-speak-chip"
                onClick={() => speakRussian(post.previewRu)}
                title="Nghe phát âm mẫu câu"
              >
                🔊 Nghe mẫu câu
              </button>
            </div>

            {post.sections.map((section, idx) => (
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

          <section className="coach-card blog-cta-banner">
            <BlogCtaArtwork isXhcn={isXhcn} />
            <div className="blog-cta-copy">
              <div className="eyebrow">
                {isXhcn ? "★ THỰC HÀNH NGAY" : "THỰC HÀNH NGAY"}
              </div>
              <h2>Kiểm tra lại phần vừa đọc trong Cổng người học</h2>
              <p>
                Đăng nhập vào Cổng người học để luyện bài 30–50 câu theo đúng
                trình độ {post.level} và xem giải thích chi tiết bằng tiếng
                Việt.
              </p>
            </div>
            <Link className="primary blog-cta-btn" href={portalHref}>
              {user ? "Vào luyện tập →" : "Đăng nhập Cổng người học →"}
            </Link>
          </section>

          <section className="blog-related">
            <h2>Bài viết liên quan</h2>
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
                    Đọc chi tiết →
                  </Link>
                </article>
              ))}
            </div>
          </section>
        </main>
      </div>

      <footer className="blog-footer">
        <div className="blog-footer-inner">
          <Link href="/">← Quay lại Blog tiếng Nga</Link>
          <Link href={portalHref}>Cổng người học →</Link>
        </div>
      </footer>
    </div>
  );
}
