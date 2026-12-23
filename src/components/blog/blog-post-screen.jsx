"use client";

import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { blogPosts } from "@/lib/shared/blog-posts";
import { BlogHeader } from "./blog-header";

export function BlogPostScreen({ post }) {
  const { user } = useTrainer();
  const portalHref = user ? "/portal" : "/login";
  const related = blogPosts.filter((p) => p.slug !== post.slug).slice(0, 2);

  return (
    <div className="blog-shell">
      <BlogHeader showBackToBlog />

      <main className="blog-main blog-article-main" id="main" tabIndex={-1}>
        <article className="panel blog-article">
          <div className="blog-card-meta">
            <span className="badge">{post.categoryLabel}</span>
            <span>
              Trình độ {post.level} · {post.readTime} · {post.date}
            </span>
          </div>

          <h1>{post.title}</h1>
          <p className="blog-article-excerpt">{post.excerpt}</p>

          <div className="blog-article-quote" lang="ru">
            {post.previewRu}
          </div>

          {post.sections.map((section) => (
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
            <div className="eyebrow">THỰC HÀNH NGAY</div>
            <h2>Kiểm tra lại phần vừa đọc trong Cổng người học</h2>
            <p>
              Đăng nhập vào Cổng người học để luyện bài 30–50 câu theo đúng
              trình độ {post.level} và xem giải thích chi tiết bằng tiếng Việt.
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

      <footer className="blog-footer">
        <div className="blog-footer-inner">
          <Link href="/">← Quay lại Blog tiếng Nga</Link>
          <Link href={portalHref}>Cổng người học →</Link>
        </div>
      </footer>
    </div>
  );
}
