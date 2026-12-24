"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { Pagination } from "@/components/ui/pagination";
import { formatDate } from "@/lib/client/constants";
import { pick } from "@/lib/shared/i18n";
import {
  AdminListBar,
  AdminSearchCard,
  AdminSearchToggleButton,
} from "./admin-list-chrome";
import { AdminTableFrame } from "./admin-table-frame";

const CATEGORY_LABELS = {
  lesson: ["Nội dung bài học", "Урок и материал"],
  exam: ["Đề thi & Bài tập", "Тесты и задания"],
  feature: ["Tính năng hệ thống", "Функционал"],
  bug: ["Báo lỗi kỹ thuật", "Ошибка"],
  report: ["Phản ánh / Khiếu nại", "Обращение / жалоба"],
  other: ["Góp ý khác", "Другое"],
};

export function AdminFeedbackScreen() {
  const { api, can, lang } = useTrainer();
  const canView = can("FEEDBACK_VIEW");
  const canManage = can("FEEDBACK_MANAGE");

  const [stateTab, setStateTab] = useState("all");
  const [category, setCategory] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [liveSearch, setLiveSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState("NEWEST");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");
  const [exporting, setExporting] = useState(false);

  const [openMenuId, setOpenMenuId] = useState(null);
  const [detailTarget, setDetailTarget] = useState(null);
  const [replyNote, setReplyNote] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyAction, setBusyAction] = useState(false);

  const reqSeqRef = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(liveSearch);
      setPage(0);
    }, 220);
    return () => clearTimeout(t);
  }, [liveSearch]);

  useEffect(() => {
    if (!openMenuId) return;
    const onDoc = (e) => {
      if (!e.target.closest?.(".admin-row-menu-wrap")) setOpenMenuId(null);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [openMenuId]);

  const loadFeedback = useCallback(async () => {
    if (!canView) return;
    const seq = ++reqSeqRef.current;
    setLoading((prev) => prev || !data);
    setIsSearching(true);
    setError("");
    try {
      const res = await api("/api/admin/feedback", {
        action: "list",
        state: stateTab,
        category,
        search: debouncedSearch,
        sort,
        offset: page * pageSize,
        limit: pageSize,
      });
      if (seq !== reqSeqRef.current) return;
      setData(res);
    } catch (err) {
      if (seq !== reqSeqRef.current) return;
      setError(err.message);
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false);
        setIsSearching(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, canView, category, debouncedSearch, page, pageSize, sort, stateTab]);

  useEffect(() => {
    loadFeedback();
  }, [loadFeedback]);

  async function toggleStatus(row, adminReplyText) {
    setBusyAction(true);
    setError("");
    setBanner("");
    const nextStatus = row.status === "done" ? "new" : "done";
    try {
      const updated = await api("/api/admin/feedback", {
        action: "update",
        id: row.id,
        status: nextStatus,
        ...(typeof adminReplyText === "string" && adminReplyText.trim()
          ? { adminReply: adminReplyText.trim() }
          : {}),
      });
      setBanner(
        nextStatus === "done"
          ? pick(
              lang,
              "Đã đánh dấu góp ý đã xử lý.",
              "Отмечено как обработанное.",
            )
          : pick(lang, "Đã mở lại trạng thái mới.", "Возвращено в новые."),
      );
      if (detailTarget?.id === row.id) {
        setDetailTarget(
          updated?.feedback || {
            ...row,
            status: nextStatus,
            ...(adminReplyText?.trim()
              ? { adminReply: adminReplyText.trim() }
              : {}),
          },
        );
      }
      await loadFeedback();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setBusyAction(true);
    setError("");
    setBanner("");
    try {
      await api("/api/admin/feedback", {
        action: "delete",
        id: deleteTarget.id,
      });
      setBanner(pick(lang, "Đã xóa góp ý.", "Отзыв удалён."));
      setDeleteTarget(null);
      if (detailTarget?.id === deleteTarget.id) setDetailTarget(null);
      await loadFeedback();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    setError("");
    try {
      const res = await api("/api/admin/feedback", {
        action: "export",
        state: stateTab,
        category,
        search: debouncedSearch,
        sort,
      });
      const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename || "russo-feedback.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  }

  if (!canView) {
    return (
      <section className="admin-card admin-empty-state">
        <h1>{pick(lang, "Không có quyền xem góp ý", "Нет доступа")}</h1>
      </section>
    );
  }

  const rows = data?.rows || [];
  const tabCounts = data?.tabCounts || { all: 0, new: 0, done: 0 };
  const activeFilterCount = [
    liveSearch.trim(),
    category,
    stateTab !== "all" ? stateTab : "",
  ].filter(Boolean).length;

  function resetFeedbackFilters() {
    setLiveSearch("");
    setDebouncedSearch("");
    setCategory("");
    setStateTab("all");
    setPage(0);
  }

  return (
    <div className="admin-page-stack">
      <AdminListBar
        title={pick(lang, "Góp ý bạn đọc", "Отзывы и предложения")}
        badge={`${tabCounts.new} ${pick(lang, "chưa xử lý", "новых")}`}
        lang={lang}
      >
        <AdminSearchToggleButton
          open={showSearch}
          onToggle={() => setShowSearch((v) => !v)}
          activeCount={activeFilterCount}
          lang={lang}
        />
      </AdminListBar>

      <AdminSearchCard
        open={showSearch}
        lang={lang}
        onSubmit={() => {
          setDebouncedSearch(liveSearch);
          setPage(0);
        }}
        onReset={resetFeedbackFilters}
        extraActions={
          <button
            type="button"
            className="admin-btn-outline"
            disabled={loading || exporting}
            onClick={handleExport}
          >
            {exporting
              ? pick(lang, "Đang xuất…", "Экспорт…")
              : pick(lang, "Xuất CSV", "Экспорт CSV")}
          </button>
        }
      >
        <label className="admin-horiz-field">
          <span>{pick(lang, "Từ khóa", "Поиск")}</span>
          <input
            type="search"
            maxLength={120}
            value={liveSearch}
            onChange={(e) => setLiveSearch(e.target.value)}
            placeholder={pick(
              lang,
              "Nội dung góp ý, liên hệ, tài khoản, URL…",
              "Текст, контакт, логин или страница…",
            )}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Phân loại", "Категория")}</span>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(0);
            }}
          >
            <option value="">{pick(lang, "-- Tất cả --", "-- Все --")}</option>
            {Object.entries(CATEGORY_LABELS).map(([k, [vi, ru]]) => (
              <option key={k} value={k}>
                {pick(lang, vi, ru)}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Trạng thái", "Статус")}</span>
          <select
            value={stateTab}
            onChange={(e) => {
              setStateTab(e.target.value);
              setPage(0);
            }}
          >
            <option value="all">
              {pick(lang, "-- Tất cả --", "-- Все --")}
            </option>
            <option value="new">
              {pick(lang, "Mới (chưa xử lý)", "Новые")}
            </option>
            <option value="done">
              {pick(lang, "Đã xử lý", "Обработанные")}
            </option>
          </select>
        </label>
      </AdminSearchCard>

      {banner && (
        <div className="admin-alert is-success" role="status">
          {banner}
        </div>
      )}
      {error && (
        <div className="admin-alert is-error" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="admin-btn-link"
            onClick={loadFeedback}
          >
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </div>
      )}

      <section className="admin-card admin-panel-card">
        <div className="admin-panel-top">
          <div className="admin-underline-tabs" role="tablist">
            {[
              ["all", "Tất cả", "Все", tabCounts.all],
              ["new", "Mới (chưa xử lý)", "Новые", tabCounts.new],
              ["done", "Đã xử lý", "Обработанные", tabCounts.done],
            ].map(([id, vi, ru, count]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={stateTab === id}
                className={`admin-underline-tab${stateTab === id ? " active" : ""}`}
                onClick={() => {
                  setStateTab(id);
                  setPage(0);
                }}
              >
                <span>{pick(lang, vi, ru)}</span>
                <span className="admin-tab-count">{count}</span>
              </button>
            ))}
          </div>

          <div className="admin-panel-top-right">
            {isSearching && (
              <span className="admin-live-spinner" aria-hidden="true" />
            )}
            {!showSearch && (liveSearch.trim() || category) && (
              <button
                type="button"
                className="admin-active-filter-chip"
                onClick={resetFeedbackFilters}
              >
                {pick(
                  lang,
                  `Đang lọc (${activeFilterCount}) · Xóa`,
                  `Фильтр (${activeFilterCount}) ×`,
                )}
              </button>
            )}
            <label className="admin-sort-select">
              <span>{pick(lang, "Sắp xếp:", "Сортировка:")}</span>
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(0);
                }}
              >
                <option value="NEWEST">
                  {pick(lang, "Mới nhất", "Сначала новые")}
                </option>
                <option value="OLDEST">
                  {pick(lang, "Cũ nhất", "Сначала старые")}
                </option>
                <option value="STATUS_NEW_FIRST">
                  {pick(lang, "Chưa xử lý lên đầu", "Сначала необработанные")}
                </option>
              </select>
            </label>
          </div>
        </div>

        {loading && !data ? (
          <div className="admin-table-skeleton" aria-busy="true">
            {pick(lang, "Đang tải góp ý…", "Загрузка отзывов…")}
          </div>
        ) : !rows.length ? (
          <div className="admin-empty-mini">
            <p>
              {pick(
                lang,
                "Chưa có góp ý nào phù hợp bộ lọc.",
                "Отзывов не найдено.",
              )}
            </p>
          </div>
        ) : (
          <AdminTableFrame>
            <table className="admin-table admin-table-bordered">
              <thead>
                <tr>
                  <th className="admin-col-stt">STT</th>
                  <th>{pick(lang, "Nội dung góp ý", "Сообщение")}</th>
                  <th>{pick(lang, "Phân loại", "Категория")}</th>
                  <th>{pick(lang, "Người gửi / Liên hệ", "Отправитель")}</th>
                  <th>{pick(lang, "Trang gửi", "Страница")}</th>
                  <th>{pick(lang, "Ngày gửi", "Дата")}</th>
                  <th>{pick(lang, "Trạng thái", "Статус")}</th>
                  <th className="admin-col-actions">
                    {pick(lang, "Thao tác", "Действия")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, idx) => {
                  const catLabel = CATEGORY_LABELS[row.category]
                    ? pick(lang, ...CATEGORY_LABELS[row.category])
                    : row.category;
                  const isDone = row.status === "done";
                  return (
                    <tr key={row.id}>
                      <td className="admin-col-stt">
                        {page * pageSize + idx + 1}
                      </td>
                      <td>
                        <div className="admin-post-title-cell">
                          <strong>
                            {row.message.length > 96
                              ? `${row.message.slice(0, 96)}…`
                              : row.message}
                          </strong>
                        </div>
                      </td>
                      <td>
                        <span className="admin-chip">{catLabel}</span>
                      </td>
                      <td>
                        <div className="admin-post-title-cell">
                          <strong>
                            {row.username
                              ? `@${row.username}`
                              : pick(lang, "Khách", "Гость")}
                          </strong>
                          {row.contact && <small>{row.contact}</small>}
                        </div>
                      </td>
                      <td>
                        <code>{row.page || "/"}</code>
                      </td>
                      <td className="admin-nowrap">
                        {row.createdAt ? formatDate(row.createdAt, lang) : "—"}
                      </td>
                      <td>
                        <span
                          className={`admin-status-pill ${isDone ? "is-success" : "is-warning"}`}
                        >
                          {isDone
                            ? pick(lang, "Đã xử lý", "Обработано")
                            : pick(lang, "Mới", "Новый")}
                        </span>
                      </td>
                      <td className="admin-col-actions">
                        <div className="admin-row-menu-wrap">
                          <button
                            type="button"
                            className="admin-btn-outline is-sm"
                            disabled={busyAction}
                            onClick={() =>
                              setOpenMenuId((cur) =>
                                cur === row.id ? null : row.id,
                              )
                            }
                          >
                            {pick(lang, "Thao tác ▾", "Действия ▾")}
                          </button>
                          {openMenuId === row.id && (
                            <div className="admin-row-menu" role="menu">
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setDetailTarget(row);
                                  setReplyNote(row.adminReply || "");
                                }}
                              >
                                {pick(lang, "Xem chi tiết", "Подробнее")}
                              </button>
                              {canManage && (
                                <>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      toggleStatus(row);
                                    }}
                                  >
                                    {isDone
                                      ? pick(
                                          lang,
                                          "Đánh dấu chưa xử lý",
                                          "Вернуть в новые",
                                        )
                                      : pick(
                                          lang,
                                          "Đánh dấu đã xử lý",
                                          "Отметить выполненным",
                                        )}
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="is-danger"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setDeleteTarget(row);
                                    }}
                                  >
                                    {pick(lang, "Xóa góp ý", "Удалить")}
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </AdminTableFrame>
        )}

        {data && (
          <div className="admin-table-footer">
            <div className="admin-footer-meta">
              <span className="admin-muted-note">
                {pick(
                  lang,
                  `Hiển thị ${rows.length} / ${data.total} góp ý`,
                  `Показано ${rows.length} из ${data.total}`,
                )}
              </span>
              <label className="admin-sort-select">
                <span>{pick(lang, "Số dòng:", "Строк:")}</span>
                <select
                  className="admin-pagesize-select"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(0);
                  }}
                >
                  {[10, 20, 50].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <Pagination
              page={page}
              hasMore={!!data.hasMore}
              disabled={loading}
              onChange={setPage}
            />
          </div>
        )}
      </section>

      {detailTarget && (
        <div className="admin-modal-backdrop" role="presentation">
          <div
            className="admin-modal-card is-wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="fb-detail-title"
          >
            <div className="admin-dialog-top">
              <div>
                <span className="admin-eyebrow">
                  {pick(lang, "CHI TIẾT GÓP Ý", "ДЕТАЛИ ОТЗЫВА")}
                </span>
                <h3 id="fb-detail-title">
                  {CATEGORY_LABELS[detailTarget.category]
                    ? pick(lang, ...CATEGORY_LABELS[detailTarget.category])
                    : detailTarget.category}
                </h3>
              </div>
              <button
                type="button"
                className="admin-btn-outline is-sm"
                onClick={() => setDetailTarget(null)}
              >
                {pick(lang, "Đóng", "Закрыть")}
              </button>
            </div>

            <div className="admin-detail-banner">
              <div className="admin-detail-identity">
                <strong>
                  {detailTarget.username
                    ? `@${detailTarget.username}`
                    : pick(lang, "Khách vãng lai", "Гость")}
                  {detailTarget.senderRole
                    ? ` · ${detailTarget.senderRole}`
                    : ""}
                </strong>
                <span className="admin-detail-sub">
                  <b>
                    {detailTarget.contact ||
                      pick(lang, "Không để lại liên hệ", "Без контакта")}
                  </b>
                  <span>·</span>
                  <span>
                    {detailTarget.createdAt
                      ? formatDate(detailTarget.createdAt, lang)
                      : "—"}
                  </span>
                </span>
              </div>
              <span
                className={`admin-status-pill ${detailTarget.status === "done" ? "is-success" : "is-warning"}`}
              >
                {detailTarget.status === "done"
                  ? pick(lang, "Đã xử lý", "Обработано")
                  : pick(lang, "Mới", "Новый")}
              </span>
            </div>

            <dl className="admin-detail-grid">
              <div className="admin-detail-cell">
                <span>{pick(lang, "Trang gửi", "Страница")}</span>
                <strong>{detailTarget.page || "/"}</strong>
              </div>
              <div className="admin-detail-cell">
                <span>{pick(lang, "Mã góp ý", "ID")}</span>
                <strong>{detailTarget.id}</strong>
              </div>
              {detailTarget.title && (
                <div className="admin-detail-cell is-full">
                  <span>{pick(lang, "Tiêu đề", "Заголовок")}</span>
                  <strong>{detailTarget.title}</strong>
                </div>
              )}
              <div className="admin-detail-cell is-full">
                <span>{pick(lang, "Nội dung góp ý", "Текст сообщения")}</span>
                <strong>{detailTarget.message}</strong>
              </div>
              {detailTarget.adminReply && (
                <div className="admin-detail-cell is-full">
                  <span>
                    {pick(
                      lang,
                      "Phản hồi đã gửi lại người dùng",
                      "Отправленный ответ",
                    )}
                  </span>
                  <strong>{detailTarget.adminReply}</strong>
                </div>
              )}
            </dl>

            {canManage && (
              <div className="fb-admin-modal-reply">
                <label className="admin-field">
                  <span>
                    {pick(
                      lang,
                      "Ghi chú phản hồi cho người gửi (tùy chọn)",
                      "Ответ пользователю (необязательно)",
                    )}
                  </span>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={replyNote}
                    onChange={(e) => setReplyNote(e.target.value)}
                    placeholder={pick(
                      lang,
                      "Nhập lời phản hồi để học viên / giảng viên / blogger theo dõi…",
                      "Напишите ответ автору обращения…",
                    )}
                  />
                </label>
                <div className="admin-modal-actions">
                  <button
                    type="button"
                    className="admin-btn-primary"
                    disabled={busyAction}
                    onClick={() => toggleStatus(detailTarget, replyNote)}
                  >
                    {detailTarget.status === "done"
                      ? pick(lang, "Mở lại trạng thái mới", "Вернуть в новые")
                      : pick(
                          lang,
                          "Lưu & đánh dấu đã xử lý",
                          "Сохранить и закрыть",
                        )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="admin-modal-backdrop" role="presentation">
          <div
            className="admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="del-fb-title"
          >
            <h3 id="del-fb-title">
              {pick(lang, "Xóa góp ý", "Удалить отзыв")}
            </h3>
            <p>
              {pick(
                lang,
                "Bạn chắc chắn muốn xóa phản hồi này? Thao tác không thể hoàn tác.",
                "Удалить этот отзыв? Действие необратимо.",
              )}
            </p>
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-btn-outline"
                disabled={busyAction}
                onClick={() => setDeleteTarget(null)}
              >
                {pick(lang, "Hủy", "Отмена")}
              </button>
              <button
                type="button"
                className="admin-btn-primary"
                disabled={busyAction}
                onClick={confirmDelete}
              >
                {pick(lang, "Xác nhận xóa", "Удалить")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
