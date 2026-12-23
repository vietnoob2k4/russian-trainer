"use client";

import { useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import {
  blogCategories,
  blogPosts,
  cefrMilestones,
  quickTips,
} from "@/lib/shared/blog-posts";
import { BlogHeader } from "./blog-header";

export function BlogScreen() {
  const { user } = useTrainer();
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const portalHref = user ? "/portal" : "/login";

  const featured = blogPosts.find((p) => p.featured) || blogPosts[0];
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = blogPosts.filter((post) => {
    const matchCategory = category === "all" || post.category === category;
    if (!matchCategory) return false;
    if (!normalizedQuery) return true;
    return (
      post.title.toLowerCase().includes(normalizedQuery) ||
      post.excerpt.toLowerCase().includes(normalizedQuery) ||
      post.previewRu.toLowerCase().includes(normalizedQuery) ||
      post.categoryLabel.toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <div className="blog-shell">
      <BlogHeader />

      <main className="blog-main" id="main" tabIndex={-1}>
        <section className="blog-hero">
          <div className="blog-hero-copy">
            <div className="eyebrow">ЖУРНАЛ РУССКОГО ЯЗЫКА · A1–C2</div>
            <h1>
              Học tiếng Nga từ những trang viết <em>gần gũi và rõ ràng.</em>
            </h1>
            <p className="blog-hero-lead">
              Đọc miễn phí các bài hướng dẫn phát âm, bản chất 6 cách, thể động
              từ và mẫu câu giao tiếp thực tế. Khi sẵn sàng làm bài tập tương
              tác, bấm vào <strong>Cổng người học</strong> để đăng nhập và lưu
              tiến độ của riêng bạn.
            </p>
            <div className="blog-hero-actions">
              <a className="secondary" href="#articles">
                Khám phá bài viết
              </a>
              <Link className="primary" href={portalHref}>
                {user
                  ? "Mở Cổng người học →"
                  : "Đến Cổng người học (Đăng nhập) →"}
              </Link>
            </div>
          </div>

          <aside
            className="blog-hero-card"
            aria-label="Bài viết nổi bật và cụm từ hôm nay"
          >
            <div className="blog-phrase-box">
              <span className="small-label">ФРАЗА ДНЯ · CỤM TỪ HÔM NAY</span>
              <p className="blog-phrase-ru" lang="ru">
                «Терпение и труд всё перетрут.»
              </p>
              <span className="blog-phrase-vi">
                Kiên nhẫn và chăm chỉ sẽ vượt qua mọi khó khăn — có công mài
                sắt, có ngày nên kim.
              </span>
            </div>

            <div className="blog-featured-mini">
              <div className="blog-card-meta">
                <span className="badge">{featured.level}</span>
                <span>{featured.readTime}</span>
              </div>
              <h2>{featured.title}</h2>
              <p>{featured.excerpt}</p>
              <Link className="blog-read-link" href={`/blog/${featured.slug}`}>
                Đọc bài mở đầu →
              </Link>
            </div>
          </aside>
        </section>

        <section className="blog-section" id="articles">
          <div className="blog-section-head">
            <div>
              <div className="eyebrow">CHUYÊN MỤC BÀI VIẾT</div>
              <h2>Tài liệu tự học chọn lọc</h2>
            </div>
            <label className="blog-search">
              <span className="sr-only">Tìm bài viết</span>
              <input
                type="search"
                placeholder="Tìm bài viết, ví dụ… (vd: Cyrillic, 6 cách)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>

          <div className="blog-tabs" role="tablist" aria-label="Lọc chuyên mục">
            {blogCategories.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={category === item.id}
                className={category === item.id ? "primary" : "secondary"}
                onClick={() => setCategory(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="panel empty">
              <h3>Chưa tìm thấy bài viết phù hợp</h3>
              <p>Hãy thử từ khóa khác hoặc chọn mục Tất cả.</p>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setCategory("all");
                  setQuery("");
                }}
              >
                Xem tất cả bài viết
              </button>
            </div>
          ) : (
            <div className="blog-grid">
              {filtered.map((post) => (
                <article className="panel blog-card" key={post.slug}>
                  <div className="blog-card-meta">
                    <span className="badge">{post.categoryLabel}</span>
                    <span>
                      {post.level} · {post.readTime}
                    </span>
                  </div>
                  <h3>
                    <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                  </h3>
                  <p className="blog-card-excerpt">{post.excerpt}</p>
                  <p className="blog-card-ru" lang="ru">
                    {post.previewRu}
                  </p>
                  <div className="blog-card-foot">
                    <span className="tiny">{post.date}</span>
                    <Link
                      className="blog-read-link"
                      href={`/blog/${post.slug}`}
                    >
                      Đọc chi tiết →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="blog-section" id="roadmap">
          <div className="blog-section-head">
            <div>
              <div className="eyebrow">LỘ TRÌNH CHUẨN CHÂU ÂU</div>
              <h2>Từ A1 đến C2 cùng Russo</h2>
            </div>
            <Link className="secondary" href={portalHref}>
              Vào làm bài đánh giá →
            </Link>
          </div>
          <div className="blog-roadmap">
            {cefrMilestones.map(([level, name, desc]) => (
              <div className="panel blog-milestone" key={level}>
                <span className="blog-level-badge">{level}</span>
                <h3>{name}</h3>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="blog-section" id="tips">
          <div className="eyebrow">GHI NHỚ NHANH</div>
          <h2>3 mẹo nhỏ giúp đọc & nghe tự nhiên hơn</h2>
          <div className="blog-tips">
            {quickTips.map(([title, body]) => (
              <article className="panel blog-tip" key={title}>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="coach-card blog-cta-banner">
          <div>
            <div className="eyebrow">CỔNG NGƯỜI HỌC RUSSO</div>
            <h2>Đọc hiểu rồi, giờ bắt tay vào luyện tập thôi!</h2>
            <p>
              Đăng nhập vào Cổng người học để làm bài trắc nghiệm, nghe hiểu,
              luyện nói ghi âm và lưu lại lịch sử tiến bộ trên MongoDB.
            </p>
          </div>
          <Link className="primary blog-cta-btn" href={portalHref}>
            {user ? "Vào Cổng người học →" : "Đăng nhập Cổng người học →"}
          </Link>
        </section>
      </main>

      <footer className="blog-footer">
        <div className="blog-footer-inner">
          <span>
            С любовью к русскому языку · Russo Blog — Tự học tiếng Nga mỗi ngày
          </span>
          <Link href={portalHref}>Cổng người học →</Link>
        </div>
      </footer>
    </div>
  );
}
