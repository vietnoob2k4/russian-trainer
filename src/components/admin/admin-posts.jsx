"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { Pagination } from "@/components/ui/pagination";
import { blogCategoryLabels } from "@/lib/shared/blog-seed-catalog";
import { formatDate } from "@/lib/client/constants";
import { pick } from "@/lib/shared/i18n";
import { PostStatusBadge } from "./admin-status-badge";
import {
  AdminListBar,
  AdminSearchCard,
  AdminSearchToggleButton,
} from "./admin-list-chrome";
import { AdminTableFrame } from "./admin-table-frame";

const STATUS_TABS = [
  { id: "pending", vi: "Chờ duyệt", ru: "На проверке" },
  { id: "published", vi: "Đã xuất bản", ru: "Опубликовано" },
  { id: "rejected", vi: "Từ chối", ru: "Отклонено" },
  { id: "draft", vi: "Bản nháp", ru: "Черновики" },
  { id: "hidden", vi: "Đã ẩn", ru: "Скрытые" },
  { id: "all", vi: "Tất cả", ru: "Все" },
];

export function AdminPostsScreen() {
  const { api, can, lang } = useTrainer();
  const canModerate = can("BLOG_MODERATE");
  const [chosenStatus, setStatus] = useState(null);
  const status = chosenStatus ?? (canModerate ? "pending" : "all");
  const [showSearch, setShowSearch] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState({
    search: "",
    category: "",
    dateFrom: "",
    dateTo: "",
  });
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await api("/api/admin/blog", {
        action: "list",
        status,
        search: filters.search,
        category: filters.category,
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
        offset: page * pageSize,
        limit: pageSize,
      });
      setData(res);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, [
    api,
    filters.category,
    filters.dateFrom,
    filters.dateTo,
    filters.search,
    page,
    pageSize,
    status,
  ]);

  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((old) =>
        old.search === searchInput ? old : { ...old, search: searchInput },
      );
      setPage(0);
    }, 220);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (can("BLOG_VIEW")) loadPosts();
    else setLoading(false);
  }, [can, loadPosts]);

  function applyFilter(patch) {
    setFilters((old) => ({ ...old, ...patch }));
    setPage(0);
  }

  function clearFilters() {
    setSearchInput("");
    setFilters({ search: "", category: "", dateFrom: "", dateTo: "" });
    setPage(0);
  }

  if (!can("BLOG_VIEW")) {
    return (
      <section className="admin-card admin-empty-state">
        <h1>{pick(lang, "Không có quyền xem bài viết", "Нет доступа")}</h1>
      </section>
    );
  }

  const statusCounts = data?.statusCounts || {};
  const counts = {
    ...statusCounts,
    // The tab also lists published articles with an edit in review.
    ...(typeof statusCounts.pending === "number"
      ? { pending: statusCounts.pending + (statusCounts.revisions || 0) }
      : {}),
  };
  const rows = data?.rows || [];
  const activeFilterCount = [
    searchInput.trim() || filters.search,
    filters.category,
    filters.dateFrom,
    filters.dateTo,
  ].filter(Boolean).length;
  const hasFilters = activeFilterCount > 0;

  return (
    <div className="admin-page-stack">
      <AdminListBar
        title={
          canModerate
            ? pick(lang, "Duyệt bài viết", "Модерация статей")
            : pick(lang, "Bài viết của tôi", "Мои статьи")
        }
        badge={
          typeof counts.all === "number"
            ? `${counts.all} ${pick(lang, "bài viết", "статей")}`
            : null
        }
        lang={lang}
      >
        <AdminSearchToggleButton
          open={showSearch}
          onToggle={() => setShowSearch((v) => !v)}
          activeCount={activeFilterCount}
          lang={lang}
        />
        {can("BLOG_CREATE") && (
          <Link href="/admin/posts/new" className="admin-btn-primary">
            {pick(lang, "+ Viết bài mới", "+ Новая статья")}
          </Link>
        )}
      </AdminListBar>

      <AdminSearchCard
        open={showSearch}
        lang={lang}
        onSubmit={() => applyFilter({ search: searchInput })}
        onReset={clearFilters}
      >
        <label className="admin-horiz-field">
          <span>{pick(lang, "Từ khóa", "Поиск")}</span>
          <input
            type="search"
            maxLength={120}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={pick(
              lang,
              "Tiêu đề, slug hoặc tên tác giả…",
              "Заголовок, slug или автор…",
            )}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Chuyên mục", "Рубрика")}</span>
          <select
            value={filters.category}
            onChange={(e) => applyFilter({ category: e.target.value })}
          >
            <option value="">
              {pick(lang, "-- Tất cả chuyên mục --", "-- Все рубрики --")}
            </option>
            {Object.entries(blogCategoryLabels).map(([key, item]) => (
              <option key={key} value={key}>
                {lang === "ru" ? item.ru : item.vi}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Từ ngày", "С даты")}</span>
          <input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => applyFilter({ dateFrom: e.target.value })}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Đến ngày", "По дату")}</span>
          <input
            type="date"
            value={filters.dateTo}
            onChange={(e) => applyFilter({ dateTo: e.target.value })}
          />
        </label>
      </AdminSearchCard>

      {loadError && (
        <div className="admin-alert is-error" role="alert">
          <span>{loadError}</span>
          <button type="button" className="admin-btn-link" onClick={loadPosts}>
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </div>
      )}

      <section className="admin-card admin-panel-card">
        <div className="admin-panel-top">
          <div
            className="admin-underline-tabs"
            role="tablist"
            aria-label={pick(lang, "Trạng thái bài viết", "Статусы статей")}
          >
            {STATUS_TABS.map((tab) => {
              const active = status === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`admin-underline-tab${active ? " active" : ""}`}
                  onClick={() => {
                    setStatus(tab.id);
                    setPage(0);
                  }}
                >
                  <span>{pick(lang, tab.vi, tab.ru)}</span>
                  {typeof counts[tab.id] === "number" && (
                    <span className="admin-tab-count">{counts[tab.id]}</span>
                  )}
                </button>
              );
            })}
          </div>

          {!showSearch && hasFilters && (
            <div className="admin-panel-top-right">
              <button
                type="button"
                className="admin-active-filter-chip"
                onClick={clearFilters}
              >
                {pick(
                  lang,
                  `Đang lọc (${activeFilterCount}) · Xóa`,
                  `Фильтр (${activeFilterCount}) ×`,
                )}
              </button>
            </div>
          )}
        </div>

        {loading && !data ? (
          <div className="admin-table-skeleton" aria-busy="true">
            {pick(lang, "Đang tải danh sách bài viết…", "Загрузка статей…")}
          </div>
        ) : !rows.length ? (
          <div className="admin-empty-mini">
            <p>
              {status === "pending" && !hasFilters
                ? pick(
                    lang,
                    "Hiện không có bài viết nào đang chờ duyệt.",
                    "Нет статей на проверке.",
                  )
                : pick(
                    lang,
                    "Không có bài viết phù hợp bộ lọc.",
                    "Подходящих статей нет.",
                  )}
            </p>
          </div>
        ) : (
          <AdminTableFrame>
            <table className="admin-table admin-table-bordered">
              <thead>
                <tr>
                  <th>{pick(lang, "Tiêu đề", "Заголовок")}</th>
                  <th>{pick(lang, "Tác giả", "Автор")}</th>
                  <th>{pick(lang, "Chuyên mục", "Рубрика")}</th>
                  <th>{pick(lang, "Trình độ", "Уровень")}</th>
                  <th>{pick(lang, "Ngày gửi / đăng", "Дата")}</th>
                  <th>{pick(lang, "Trạng thái", "Статус")}</th>
                  <th className="admin-col-actions">
                    {pick(lang, "Thao tác", "Действия")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((post) => (
                  <tr key={post.slug}>
                    <td>
                      <div className="admin-post-title-cell">
                        <strong>
                          {lang === "ru"
                            ? post.titleRu || post.titleVi
                            : post.titleVi}
                        </strong>
                        <small>
                          /{post.slug} · v{post.version || 1}
                        </small>
                      </div>
                    </td>
                    <td>
                      {post.authorName ||
                        pick(lang, "Chưa có thông tin", "Не указан")}
                    </td>
                    <td>
                      {lang === "ru"
                        ? post.categoryLabelRu || post.categoryLabel
                        : post.categoryLabel}
                    </td>
                    <td>
                      <span className="admin-chip">{post.level}</span>
                    </td>
                    <td className="admin-nowrap">
                      {post.submittedAt
                        ? formatDate(post.submittedAt, lang)
                        : post.date ||
                          pick(lang, "Chưa có thông tin", "Нет данных")}
                    </td>
                    <td>
                      <PostStatusBadge status={post.status} lang={lang} />
                      {post.pendingRevision && (
                        <small className="admin-muted-note">
                          {pick(
                            lang,
                            "Có bản sửa chờ duyệt",
                            "Правки на проверке",
                          )}
                        </small>
                      )}
                    </td>
                    <td className="admin-col-actions">
                      <Link
                        href={`/admin/posts/${encodeURIComponent(post.slug)}`}
                        className="admin-btn-outline is-sm"
                      >
                        {canModerate
                          ? pick(lang, "Xem xét", "Проверить")
                          : pick(lang, "Quản lý", "Открыть")}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AdminTableFrame>
        )}

        {data && (
          <div className="admin-table-footer">
            <Pagination
              page={page}
              total={data.total}
              pageSize={pageSize}
              rowCount={rows.length}
              itemLabel={pick(lang, "bài viết", "статей")}
              hasMore={!!data.hasMore}
              disabled={loading}
              onChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(0);
              }}
            />
          </div>
        )}
      </section>
    </div>
  );
}
