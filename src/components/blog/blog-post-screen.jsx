"use client";

import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { getBlogData, localizeBlogPost } from "@/lib/shared/blog-posts-ru";
import { pick } from "@/lib/shared/i18n";
import { BlogHeader } from "./blog-header";

export function BlogPostScreen({ post }) {
  const { user, lang } = useTrainer();
  const portalHref = user ? "/portal" : "/login";
  const localized = localizeBlogPost(post, lang);
  const { posts } = getBlogData(lang);
  const related = posts.filter((p) => p.slug !== post.slug).slice(0, 2);

  return (
    <div className="blog-shell">
      <BlogHeader showBackToBlog />

      <main className="blog-main blog-article-main" id="main" tabIndex={-1}>
        <article className="panel blog-article">
          <div className="blog-card-meta">
            <span className="badge">{localized.categoryLabel}</span>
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

          <div className="blog-article-quote" lang="ru">
            {localized.previewRu}
          </div>

          {localized.sections.map((section) => (
            <section className="blog-article-section" key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs.map((text, idx) => (
                <p key={idx}>{text}</p>
              ))}
              {section.examples && (
                <div className="blog-examples">
                  {section.examples.map(([head, mid, tail]) => (
                    <div className="blog-example-row" key={head}>
                      <strong lang="ru">{head}</strong>
                      <span>{mid}</span>
                      <small lang="ru">{tail}</small>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </article>

        <section className="coach-card blog-cta-banner">
          <div>
            <div className="eyebrow">
              {pick(lang, "THỰC HÀNH NGAY", "К ПРАКТИКЕ")}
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
          <Link className="primary blog-cta-btn" href={portalHref}>
            {user
              ? pick(lang, "Vào luyện tập →", "К упражнениям →")
              : pick(lang, "Đăng nhập Cổng người học →", "Войти на портал →")}
          </Link>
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

      <footer className="blog-footer">
        <div className="blog-footer-inner">
          <Link href="/">
            {pick(lang, "← Quay lại Blog tiếng Nga", "← Назад в блог")}
          </Link>
          <Link href={portalHref}>
            {pick(lang, "Cổng người học →", "Учебный портал →")}
          </Link>
        </div>
      </footer>
    </div>
  );
}
