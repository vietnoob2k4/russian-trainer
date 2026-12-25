"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { usesBlogOverview } from "@/lib/shared/permissions";
import { formatDate } from "@/lib/client/constants";
import { pick } from "@/lib/shared/i18n";
import { AdminOverviewScreen } from "./admin-overview";
import { BlogCategoryLevelCharts, StatusDonut } from "./overview-charts";
import { PostStatusBadge } from "./admin-status-badge";
import { AdminTableFrame } from "./admin-table-frame";

/** `/admin`: blog staff see their articles, everyone else the system report. */
export function OverviewScreen() {
  const { user } = useTrainer();
  return usesBlogOverview(user) ? (
    <BlogOverviewScreen />
  ) : (
    <AdminOverviewScreen />
  );
}

function PostIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <path d="M8 13h8M8 17h5" />
    </svg>
  );
}

function BlogOverviewScreen() {
  const { api, lang, can } = useTrainer();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      setData(await api("/api/admin/overview", { action: "list" }));
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    load();
  }, [load]);

  const canModerate = can("BLOG_MODERATE");
  const counts = data?.postStatusBreakdown || {};
  const posts = data?.recentPosts || [];
  const cards = [
    ["is-crimson", "Tổng bài viết", "Всего статей", counts.total],
    ["is-blue", "Đã xuất bản", "Опубликовано", counts.published],
    [
      "is-amber",
      "Chờ duyệt",
      "На проверке",
      (counts.pending || 0) + (counts.revisions || 0),
    ],
    ["is-green", "Bị từ chối", "Отклонено", counts.rejected],
  ];

  return (
    <div className="admin-page-stack">
      <section className="admin-banner-head">
        <div className="admin-banner-row">
          <div className="admin-banner-left">
            <div className="admin-banner-icon" aria-hidden="true">
              <PostIcon />
            </div>
            <div>
              <div className="admin-banner-title-line">
                <h1>{pick(lang, "Tổng quan Blog", "Обзор блога")}</h1>
                <span className="admin-banner-pill">
                  {pick(lang, "THỐNG KÊ BÀI VIẾT", "СТАТИСТИКА СТАТЕЙ")}
                </span>
              </div>
              <p className="admin-banner-sub">
                {pick(
                  lang,
                  canModerate
                    ? "Theo dõi số lượng, trạng thái và các bài viết gần đây trên Blog."
                    : "Theo dõi số lượng và trạng thái các bài viết của bạn.",
                  canModerate
                    ? "Количество, статусы и последние статьи блога."
                    : "Количество и статусы ваших статей.",
                )}
              </p>
            </div>
          </div>
        </div>
        <div className="admin-quick-links">
          {can("BLOG_CREATE") && (
            <Link href="/admin/posts/new" className="admin-quick-pill">
              {pick(lang, "+ Viết bài mới", "+ Новая статья")}
            </Link>
          )}
          <Link href="/admin/posts" className="admin-quick-pill">
            {pick(lang, "Danh sách bài viết →", "Список статей →")}
          </Link>
          {can("FEEDBACK_VIEW") && (
            <Link href="/admin/feedback" className="admin-quick-pill">
              {pick(lang, "Góp ý bạn đọc →", "Отзывы читателей →")}
            </Link>
          )}
          {can("CHAT_USE") && (
            <Link href="/messages" className="admin-quick-pill">
              {pick(lang, "Tin nhắn trực tuyến →", "Сообщения →")}
            </Link>
          )}
          <Link href="/" className="admin-quick-pill">
            {pick(lang, "Blog tiếng Nga ↗", "Блог о русском ↗")}
          </Link>
        </div>
      </section>

      {loadError && (
        <div className="admin-alert is-error" role="alert">
          <span>{loadError}</span>
          <button type="button" className="admin-btn-link" onClick={load}>
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </div>
      )}

      {loading && !data && (
        <div className="admin-kpi-grid" aria-busy="true">
          {cards.map(([cls]) => (
            <div key={cls} className="admin-card admin-kpi-card is-skeleton" />
          ))}
        </div>
      )}

      {data && (
        <>
          <section className="admin-kpi-grid" aria-label="KPI">
            {cards.map(([cls, vi, ru, count]) => (
              <Link
                key={cls}
                href="/admin/posts"
                className={`admin-kpi-gradient ${cls}`}
              >
                <span className="admin-kpi-watermark" aria-hidden="true">
                  <PostIcon />
                </span>
                <span className="admin-kpi-glass-icon" aria-hidden="true">
                  <PostIcon />
                </span>
                <span className="admin-kpi-grad-body">
                  <span className="admin-kpi-grad-label">
                    {pick(lang, vi, ru)}
                  </span>
                  <strong className="admin-kpi-grad-value">{count || 0}</strong>
                </span>
              </Link>
            ))}
          </section>

          <section className="admin-charts-grid">
            <article className="admin-card admin-colored-card">
              <div className="admin-colored-head is-amber">
                <div className="admin-colored-head-left">
                  <span className="admin-colored-icon" aria-hidden="true">
                    <PostIcon />
                  </span>
                  <h2>{pick(lang, "Bài viết gần đây", "Последние статьи")}</h2>
                </div>
                <Link href="/admin/posts" className="admin-colored-link">
                  {pick(lang, "Xem tất cả →", "Все →")}
                </Link>
              </div>
              <div className="admin-colored-body">
                {!posts.length ? (
                  <p className="admin-muted-note">
                    {pick(lang, "Chưa có bài viết nào.", "Статей пока нет.")}
                  </p>
                ) : (
                  <AdminTableFrame>
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>{pick(lang, "Tiêu đề", "Заголовок")}</th>
                          <th>{pick(lang, "Tác giả", "Автор")}</th>
                          <th>{pick(lang, "Trạng thái", "Статус")}</th>
                          <th>{pick(lang, "Ngày gửi / đăng", "Дата")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {posts.map((post) => (
                          <tr key={post.slug}>
                            <td>
                              <Link
                                href={`/admin/posts/${encodeURIComponent(post.slug)}`}
                              >
                                {lang === "ru"
                                  ? post.titleRu || post.titleVi
                                  : post.titleVi}
                              </Link>
                            </td>
                            <td>
                              {post.authorName ||
                                pick(lang, "Chưa có thông tin", "Не указан")}
                            </td>
                            <td>
                              <PostStatusBadge
                                status={post.status}
                                lang={lang}
                              />
                            </td>
                            <td className="admin-nowrap">
                              {post.submittedAt
                                ? formatDate(post.submittedAt, lang)
                                : post.date}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </AdminTableFrame>
                )}
              </div>
            </article>

            <article className="admin-card admin-colored-card">
              <div className="admin-colored-head is-crimson">
                <div className="admin-colored-head-left">
                  <span className="admin-colored-icon" aria-hidden="true">
                    <PostIcon />
                  </span>
                  <h2>{pick(lang, "Trạng thái bài viết", "Статус статей")}</h2>
                </div>
              </div>
              <div className="admin-colored-body">
                <StatusDonut breakdown={counts} lang={lang} />
              </div>
            </article>
          </section>

          <BlogCategoryLevelCharts
            categories={data.categoryBreakdown}
            levels={data.levelBreakdown}
            lang={lang}
          />
        </>
      )}
    </div>
  );
}
