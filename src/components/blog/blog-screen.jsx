"use client";

import { useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { getBlogData } from "@/lib/shared/blog-posts-ru";
import { pick } from "@/lib/shared/i18n";
import { BlogHeader } from "./blog-header";

export function BlogScreen() {
  const { user, lang } = useTrainer();
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const portalHref = user ? "/portal" : "/login";

  const {
    categories: blogCategories,
    posts: blogPosts,
    milestones: cefrMilestones,
    tips: quickTips,
  } = getBlogData(lang);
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
              {pick(
                lang,
                <>
                  Học tiếng Nga từ những trang viết <em>gần gũi và rõ ràng.</em>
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
                  Đọc miễn phí các bài hướng dẫn phát âm, bản chất 6 cách, thể
                  động từ và mẫu câu giao tiếp thực tế. Khi sẵn sàng làm bài tập
                  tương tác, bấm vào <strong>Cổng người học</strong> để đăng
                  nhập và lưu tiến độ của riêng bạn.
                </>,
                <>
                  Читайте бесплатные разборы фонетики, логики шести падежей,
                  видов глагола и живых диалогов. Когда будете готовы к
                  практике, откройте <strong>Вход для учеников</strong>, чтобы
                  решать тесты и сохранять прогресс.
                </>,
              )}
            </p>
            <div className="blog-hero-actions">
              <a className="secondary" href="#articles">
                {pick(lang, "Khám phá bài viết", "Читать статьи")}
              </a>
              <Link className="primary" href={portalHref}>
                {user
                  ? pick(lang, "Mở Cổng người học →", "Открыть портал →")
                  : pick(
                      lang,
                      "Đến Cổng người học (Đăng nhập) →",
                      "Перейти на портал (Вход) →",
                    )}
              </Link>
            </div>
          </div>

          <aside
            className="blog-hero-card"
            aria-label={pick(
              lang,
              "Bài viết nổi bật và cụm từ hôm nay",
              "Избранная статья и фраза дня",
            )}
          >
            <div className="blog-phrase-box">
              <span className="small-label">
                {pick(lang, "ФРАЗА ДНЯ · CỤM TỪ HÔM NAY", "ФРАЗА ДНЯ")}
              </span>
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

            <div className="blog-featured-mini">
              <div className="blog-card-meta">
                <span className="badge">{featured.level}</span>
                <span>{featured.readTime}</span>
              </div>
              <h2>{featured.title}</h2>
              <p>{featured.excerpt}</p>
              <Link className="blog-read-link" href={`/blog/${featured.slug}`}>
                {pick(lang, "Đọc bài mở đầu →", "Читать введение →")}
              </Link>
            </div>
          </aside>
        </section>

        <section className="blog-section" id="articles">
          <div className="blog-section-head">
            <div>
              <div className="eyebrow">
                {pick(lang, "CHUYÊN MỤC BÀI VIẾT", "РУБРИКИ БЛОГА")}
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
                  "Tìm bài viết, ví dụ… (vd: Cyrillic, 6 cách)",
                  "Поиск статей, примеров… (напр.: кириллица, падежи)",
                )}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>

          <div
            className="blog-tabs"
            role="tablist"
            aria-label={pick(lang, "Lọc chuyên mục", "Фильтр рубрик")}
          >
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
                  setQuery("");
                }}
              >
                {pick(lang, "Xem tất cả bài viết", "Показать все статьи")}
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
                      {pick(lang, "Đọc chi tiết →", "Читать дальше →")}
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
              <div className="eyebrow">
                {pick(lang, "LỘ TRÌNH CHUẨN CHÂU ÂU", "ШКАЛА УРОВНЕЙ CEFR")}
              </div>
              <h2>
                {pick(
                  lang,
                  "Từ A1 đến C2 cùng Russo",
                  "От A1 до C2 вместе с Russo",
                )}
              </h2>
            </div>
            <Link className="secondary" href={portalHref}>
              {pick(lang, "Vào làm bài đánh giá →", "Пройти тест →")}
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
          <div className="eyebrow">
            {pick(lang, "GHI NHỚ NHANH", "БЫСТРЫЕ ЗАМЕТКИ")}
          </div>
          <h2>
            {pick(
              lang,
              "3 mẹo nhỏ giúp đọc & nghe tự nhiên hơn",
              "3 подсказки для естественного чтения и слуха",
            )}
          </h2>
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
            <div className="eyebrow">
              {pick(lang, "CỔNG NGƯỜI HỌC RUSSO", "УЧЕБНЫЙ ПОРТАЛ RUSSO")}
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
              : pick(lang, "Đăng nhập Cổng người học →", "Войти на портал →")}
          </Link>
        </section>
      </main>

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
