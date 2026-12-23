"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { useRussoTheme } from "@/components/layout/theme-switch";
import {
  blogCategories,
  blogPosts,
  cefrMilestones,
  quickTips,
} from "@/lib/shared/blog-posts";
import { BlogHeader } from "./blog-header";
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

const PRIMARY_TABS = [
  { id: "articles", label: "Bài viết" },
  { id: "roadmap", label: "Lộ trình A1–C2" },
  { id: "tips", label: "Mẹo đọc chuẩn" },
];

const FALSE_FRIENDS_PREVIEW = [
  ["В в", "/v/ như chữ V", "вода (nước)"],
  ["Н н", "/n/ như chữ N", "ночь (đêm)"],
  ["Р р", "/r/ rung lưỡi", "работа (công việc)"],
  ["С с", "/s/ như chữ S", "спасибо (cảm ơn)"],
  ["У у", "/u/ như chữ U", "утро (buổi sáng)"],
  ["Х х", "/kh/ khờ nhẹ", "хорошо (tốt)"],
];

export function BlogScreen() {
  const { user } = useTrainer();
  const theme = useRussoTheme();
  const isXhcn = theme === "red-gold";
  const [activeTab, setActiveTab] = useState("articles");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const portalHref = user ? "/portal" : "/login";

  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (hash === "roadmap" || hash === "tips" || hash === "articles") {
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

  const showSpotlight = category === "all" && !normalizedQuery;
  const gridPosts = showSpotlight
    ? filtered.filter((post) => post.slug !== featured.slug)
    : filtered;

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
          {/* Compact Tab Switcher shown on viewports where header nav is hidden */}
          <div
            className="blog-mobile-tabs"
            role="tablist"
            aria-label="Chọn chuyên mục chính"
          >
            {PRIMARY_TABS.map((tab) => {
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
              PRIMARY_TABS.find((t) => t.id === activeTab)?.label || "Bài viết"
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
                          : "ЖУРНАЛ РУССКОГО ЯЗЫКА · SỐ ĐẶC BIỆT A1–C2"}
                      </span>
                    </div>
                    <h1>
                      Học tiếng Nga từ những trang viết{" "}
                      <em>gần gũi và rõ ràng.</em>
                    </h1>
                    <p className="blog-hero-lead">
                      Đọc miễn phí các bài hướng dẫn phát âm, bản chất 6 cách,
                      thể động từ và mẫu câu giao tiếp thực tế. Khi sẵn sàng làm
                      bài tập tương tác, bấm vào <strong>Cổng người học</strong>{" "}
                      để đăng nhập và lưu tiến độ của riêng bạn.
                    </p>
                    <div className="blog-hero-actions">
                      <a className="primary" href="#articles-list">
                        Khám phá bài viết ↓
                      </a>
                      <Link className="secondary" href={portalHref}>
                        {user
                          ? "Mở Cổng người học →"
                          : "Đến Cổng người học (Đăng nhập) →"}
                      </Link>
                    </div>
                    <div className="blog-hero-metrics">
                      <div className="blog-metric">
                        <strong>
                          {isXhcn ? "★ 6+ Chuyên đề" : "6+ Chuyên đề"}
                        </strong>
                        <span>Từ chữ cái đến giao tiếp</span>
                      </div>
                      <div className="blog-metric">
                        <strong>Chuẩn A1–C2</strong>
                        <span>Gắn lộ trình CEFR rõ ràng</span>
                      </div>
                      <div className="blog-metric">
                        <strong>100% Miễn phí</strong>
                        <span>Đọc nhanh không cần đăng nhập</span>
                      </div>
                    </div>
                  </div>

                  <aside
                    className="blog-hero-right"
                    aria-label="Bài viết nổi bật và cụm từ hôm nay"
                  >
                    <div className="blog-phrase-box">
                      <BlogPhraseArtwork isXhcn={isXhcn} />
                      <div className="blog-phrase-head">
                        <span className="small-label">
                          {isXhcn
                            ? "★ ФРАЗА ДНЯ · BƯU THIẾP 70-x"
                            : "ФРАЗА ДНЯ · CỤM TỪ HÔM NAY"}
                        </span>
                        <button
                          type="button"
                          className="blog-phrase-audio-chip"
                          onClick={() =>
                            speakRussian("Терпение и труд всё перетрут.")
                          }
                          title="Nghe phát âm tiếng Nga"
                        >
                          ♪ Ter-PE-ni-ye
                        </button>
                      </div>
                      <p className="blog-phrase-ru" lang="ru">
                        «Терпение и труд всё перетрут.»
                      </p>
                      <span className="blog-phrase-vi">
                        Kiên nhẫn và chăm chỉ sẽ vượt qua mọi khó khăn — có công
                        mài sắt, có ngày nên kim.
                      </span>
                    </div>

                    <Link
                      className="blog-starter-card"
                      href={`/blog/${featured.slug}`}
                    >
                      <div>
                        <div className="blog-starter-meta">
                          <span className="badge">
                            {isXhcn ? "★ BÀI MỞ ĐẦU" : "BÀI MỞ ĐẦU"}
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
                  </aside>
                </section>

                <section className="blog-section" id="articles-list">
                  <div className="blog-section-head">
                    <div>
                      <div className="eyebrow">
                        {isXhcn
                          ? "★ CHUYÊN MỤC TẠP CHÍ"
                          : "CHUYÊN MỤC BÀI VIẾT"}
                      </div>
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

                  <div
                    className="blog-tabs"
                    role="tablist"
                    aria-label="Lọc chuyên mục"
                  >
                    {blogCategories.map((item) => {
                      const count =
                        item.id === "all"
                          ? blogPosts.length
                          : blogPosts.filter((p) => p.category === item.id)
                              .length;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="tab"
                          aria-selected={category === item.id}
                          className={
                            category === item.id ? "primary" : "secondary"
                          }
                          onClick={() => setCategory(item.id)}
                        >
                          {item.id === "all"
                            ? `${item.label} (${count})`
                            : item.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="blog-category-panel" key={category}>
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
                                    ? `★ NỔI BẬT · ${featured.categoryLabel}`
                                    : `NỔI BẬT · ${featured.categoryLabel}`}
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
                                  Đọc bài mở đầu →
                                </Link>
                              </div>
                            </div>
                          </article>
                        )}

                        <div className="blog-grid">
                          {gridPosts.map((post, idx) => (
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
                                  Đọc chi tiết →
                                </Link>
                              </div>
                            </article>
                          ))}
                        </div>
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
                        ? "ПУТЬ К ЗНАНИЯМ · LỘ TRÌNH CHUẨN CHÂU ÂU"
                        : "LỘ TRÌNH CHUẨN CHÂU ÂU · CEFR A1–C2"}
                    </span>
                  </div>
                  <h1>
                    Lộ trình tự học từ <em>A1 đến C2</em> cùng Russo.
                  </h1>
                  <p className="blog-hero-lead">
                    Mỗi cấp độ có mục tiêu từ vựng, ngữ pháp và kỹ năng rõ ràng.
                    Bạn có thể chọn bài viết nền tảng tương ứng hoặc vào thẳng
                    Cổng người học để làm bài kiểm tra đầu vào.
                  </p>
                  <div className="blog-hero-actions">
                    <Link className="primary" href={portalHref}>
                      {user ? "Mở Cổng người học →" : "Vào làm bài đánh giá →"}
                    </Link>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => handleSelectTab("articles")}
                    >
                      ← Xem tất cả bài viết
                    </button>
                  </div>
                </section>

                <section className="blog-section blog-roadmap-wrap">
                  <div className="blog-section-head">
                    <div>
                      <div className="eyebrow">
                        {isXhcn ? "★ 6 CẤP ĐỘ CEFR" : "6 CẤP ĐỘ CEFR"}
                      </div>
                      <h2>Bản đồ tiến bộ A1 → C2</h2>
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
                        BÀI ĐỌC ĐỀ XUẤT THEO LỘ TRÌNH
                      </div>
                      <h2>Bắt đầu từ những bài nền tảng</h2>
                    </div>
                  </div>
                  <div className="blog-grid">
                    {blogPosts
                      .filter(
                        (p) =>
                          p.category === "roadmap" || p.level.includes("A1"),
                      )
                      .slice(0, 3)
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
                              Đọc chi tiết →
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
                        ? "ПРАВИЛЬНОЕ ЧТЕНИЕ · MẸO ĐỌC & PHÁT ÂM CHUẨN"
                        : "GHI NHỚ NHANH · MẸO ĐỌC & PHÁT ÂM CHUẨN"}
                    </span>
                  </div>
                  <h1>
                    3 quy tắc cốt lõi giúp <em>đọc &amp; nghe tự nhiên</em> ngay
                    từ tuần đầu.
                  </h1>
                  <p className="blog-hero-lead">
                    Nắm vững hiện tượng giảm âm Аканье, tránh bẫy 6 chữ cái
                    “nhìn quen đọc khác” và luyện nghe trực tiếp bằng âm thanh
                    mẫu ngay dưới đây.
                  </p>
                  <div className="blog-hero-actions">
                    <Link
                      className="primary"
                      href="/blog/bang-chu-cai-cyrillic-trong-20-phut"
                    >
                      Đọc bài Bảng chữ cái 20 phút →
                    </Link>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => handleSelectTab("articles")}
                    >
                      ← Quay lại Bài viết
                    </button>
                  </div>
                </section>

                <section className="blog-section">
                  <div className="eyebrow">
                    {isXhcn ? "★ 3 MẸO CỐT LÕI" : "3 MẸO CỐT LÕI"}
                  </div>
                  <h2>Ghi nhớ nhanh khi luyện đọc</h2>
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
                      <div className="eyebrow">BẢNG NHẮC NHANH CYRILLIC</div>
                      <h2>6 chữ cái “đánh lừa thị giác” (bấm để nghe mẫu)</h2>
                    </div>
                  </div>
                  <div className="blog-flashcard-grid">
                    {FALSE_FRIENDS_PREVIEW.map(([glyph, rule, example]) => (
                      <button
                        type="button"
                        className="blog-letter-card blog-letter-card-btn"
                        key={glyph}
                        onClick={() => speakRussian(example.split(" ")[0])}
                        title="Nhấn để nghe phát âm tiếng Nga"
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

            <section className="coach-card blog-cta-banner">
              <BlogCtaArtwork isXhcn={isXhcn} />
              <div className="blog-cta-copy">
                <div className="eyebrow">
                  {isXhcn
                    ? "★ CỔNG NGƯỜI HỌC RUSSO · 1970s EDITION"
                    : "CỔNG NGƯỜI HỌC RUSSO"}
                </div>
                <h2>Đọc hiểu rồi, giờ bắt tay vào luyện tập thôi!</h2>
                <p>
                  Đăng nhập vào Cổng người học để làm bài trắc nghiệm, nghe
                  hiểu, luyện nói ghi âm và lưu lại lịch sử tiến bộ trên
                  MongoDB.
                </p>
              </div>
              <Link className="primary blog-cta-btn" href={portalHref}>
                {user ? "Vào Cổng người học →" : "Mở Cổng người học →"}
              </Link>
            </section>
          </div>
        </main>

        <BlogStickyRight isXhcn={isXhcn} portalHref={portalHref} user={user} />
      </div>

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
