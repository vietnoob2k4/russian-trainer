"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";
import {
  AdminListBar,
  AdminSearchCard,
  AdminSearchToggleButton,
} from "./admin-list-chrome";

const ICON_OPTIONS = [
  ["chart", "Biểu đồ", "График"],
  ["users", "Người dùng", "Пользователи"],
  ["shield", "Phân quyền", "Доступ"],
  ["layers", "Module / Lớp", "Модули"],
  ["exercises", "Bài tập", "Задания"],
  ["book", "Giảng dạy", "Обучение"],
  ["blog", "Bài viết", "Блог"],
  ["message", "Tin nhắn", "Чат"],
  ["globe", "Công khai", "Публичный"],
  ["sliders", "Cấu hình", "Настройки"],
];

export function ModuleSvgIcon({ name }) {
  switch (name) {
    case "chart":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
        </svg>
      );
    case "users":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "shield":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        </svg>
      );
    case "exercises":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M9 11l3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      );
    case "blog":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
        </svg>
      );
    case "book":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case "message":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case "globe":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      );
    case "sliders":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <line x1="4" y1="21" x2="4" y2="14" />
          <line x1="4" y1="10" x2="4" y2="3" />
          <line x1="12" y1="21" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12" y2="3" />
          <line x1="20" y1="21" x2="20" y2="16" />
          <line x1="20" y1="12" x2="20" y2="3" />
        </svg>
      );
    default:
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <polygon points="12 2 2 7 12 12 22 7 12 2" />
          <polyline points="2 17 12 22 22 17" />
          <polyline points="2 12 12 17 22 12" />
        </svg>
      );
  }
}

const emptyForm = () => ({
  id: null,
  code: "",
  name: "",
  nameRu: "",
  icon: "layers",
  order: 10,
  link: "",
  isShow: true,
});

export function AdminModulesScreen() {
  const { api, can, lang } = useTrainer();
  const canView = can("ROLE_VIEW");
  const canManage = can("ROLE_MANAGE");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [showTab, setShowTab] = useState("all");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  const [openMenuId, setOpenMenuId] = useState(null);
  const [formModal, setFormModal] = useState(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 220);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!openMenuId) return;
    const onDoc = (e) => {
      if (!e.target.closest?.(".admin-row-menu-wrap")) setOpenMenuId(null);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [openMenuId]);

  const loadModules = useCallback(async () => {
    if (!canView) return;
    setLoading((v) => v || !data);
    setError("");
    try {
      const res = await api("/api/admin/modules", {
        action: "list",
        search: debouncedSearch,
        isShow: showTab === "all" ? undefined : showTab === "visible",
      });
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, canView, debouncedSearch, showTab]);

  useEffect(() => {
    loadModules();
  }, [loadModules]);

  function notifyMenuChanged() {
    window.dispatchEvent(new CustomEvent("russo-admin-menu-refresh"));
  }

  async function toggleShow(mod) {
    setTogglingId(mod.id);
    setError("");
    setBanner("");
    try {
      await api("/api/admin/modules", { action: "toggle", id: mod.id });
      notifyMenuChanged();
      setBanner(
        pick(
          lang,
          `Đã cập nhật hiển thị module "${mod.name}".`,
          `Видимость модуля «${mod.name}» обновлена.`,
        ),
      );
      await loadModules();
    } catch (err) {
      setError(err.message);
    } finally {
      setTogglingId(null);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!formModal) return;
    setSaving(true);
    setFormError("");
    setBanner("");
    try {
      const isEdit = !!formModal.id;
      await api("/api/admin/modules", {
        action: isEdit ? "update" : "create",
        ...(isEdit ? { id: formModal.id } : {}),
        code: formModal.code,
        name: formModal.name,
        nameRu: formModal.nameRu,
        icon: formModal.icon,
        order: Number(formModal.order) || 1,
        link: formModal.link,
        isShow: !!formModal.isShow,
      });
      notifyMenuChanged();
      setFormModal(null);
      setBanner(
        isEdit
          ? pick(lang, "Đã cập nhật module.", "Модуль обновлён.")
          : pick(lang, "Đã thêm module mới.", "Модуль создан."),
      );
      await loadModules();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setSaving(true);
    setError("");
    setBanner("");
    try {
      await api("/api/admin/modules", {
        action: "delete",
        id: deleteTarget.id,
      });
      notifyMenuChanged();
      setDeleteTarget(null);
      setBanner(pick(lang, "Đã xóa module.", "Модуль удалён."));
      await loadModules();
    } catch (err) {
      setError(err.message);
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  }

  if (!canView) {
    return (
      <section className="admin-card admin-empty-state">
        <h1>{pick(lang, "Không có quyền xem Module", "Нет доступа")}</h1>
      </section>
    );
  }

  const rows = data?.rows || [];
  const summary = data?.summary || { total: 0, visible: 0, hidden: 0 };
  const activeFilterCount = [
    search.trim(),
    showTab !== "all" ? showTab : "",
  ].filter(Boolean).length;

  return (
    <div className="admin-page-stack">
      <AdminListBar
        title={pick(lang, "Quản lý Module", "Управление модулями")}
        badge={`${summary.total} ${pick(lang, "module", "модулей")}`}
        lang={lang}
      >
        <AdminSearchToggleButton
          open={showSearch}
          onToggle={() => setShowSearch((v) => !v)}
          activeCount={activeFilterCount}
          lang={lang}
        />
        <Link href="/admin/operations" className="admin-btn-outline">
          {pick(lang, "Quản lý Chức năng →", "Операции меню →")}
        </Link>
        {canManage && (
          <button
            type="button"
            className="admin-btn-primary"
            onClick={() => {
              setFormError("");
              setFormModal(emptyForm());
            }}
          >
            + {pick(lang, "Thêm mới", "Добавить")}
          </button>
        )}
      </AdminListBar>

      <AdminSearchCard
        open={showSearch}
        lang={lang}
        onSubmit={() => {
          setDebouncedSearch(search);
          loadModules();
        }}
        onReset={() => {
          setSearch("");
          setDebouncedSearch("");
          setShowTab("all");
        }}
      >
        <label className="admin-horiz-field">
          <span>{pick(lang, "Từ khóa", "Поиск")}</span>
          <input
            type="search"
            maxLength={120}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={pick(
              lang,
              "Mã module, tên hoặc đường dẫn…",
              "Код, название или путь…",
            )}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Hiển thị", "Видимость")}</span>
          <select value={showTab} onChange={(e) => setShowTab(e.target.value)}>
            <option value="all">
              {pick(lang, "-- Tất cả --", "-- Все --")}
            </option>
            <option value="visible">
              {pick(lang, "Đang hiển thị", "Видимые")}
            </option>
            <option value="hidden">{pick(lang, "Đang ẩn", "Скрытые")}</option>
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
            onClick={loadModules}
          >
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </div>
      )}

      <section className="admin-card admin-panel-card">
        <div className="admin-panel-top">
          <div className="admin-underline-tabs" role="tablist">
            {[
              ["all", "Tất cả", "Все", summary.total],
              ["visible", "Đang hiển thị", "Видимые", summary.visible],
              ["hidden", "Đang ẩn", "Скрытые", summary.hidden],
            ].map(([id, vi, ru, count]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={showTab === id}
                className={`admin-underline-tab${showTab === id ? " active" : ""}`}
                onClick={() => setShowTab(id)}
              >
                <span>{pick(lang, vi, ru)}</span>
                <span className="admin-tab-count">{count}</span>
              </button>
            ))}
          </div>

          {!showSearch && search.trim() && (
            <div className="admin-panel-top-right">
              <button
                type="button"
                className="admin-active-filter-chip"
                onClick={() => {
                  setSearch("");
                  setDebouncedSearch("");
                }}
              >
                {pick(lang, `Từ khóa: "${search.trim()}" ×`, `Поиск ×`)}
              </button>
            </div>
          )}
        </div>

        {loading && !data ? (
          <div className="admin-table-skeleton" aria-busy="true">
            {pick(lang, "Đang tải danh sách module…", "Загрузка модулей…")}
          </div>
        ) : !rows.length ? (
          <div className="admin-empty-mini">
            <p>
              {pick(lang, "Không có module phù hợp.", "Модули не найдены.")}
            </p>
          </div>
        ) : (
          <div className="admin-table-scroll">
            <table className="admin-table admin-table-bordered">
              <thead>
                <tr>
                  <th className="admin-col-stt">STT</th>
                  <th>{pick(lang, "Mã module", "Код")}</th>
                  <th>{pick(lang, "Tên module", "Название")}</th>
                  <th>{pick(lang, "Biểu tượng", "Иконка")}</th>
                  <th>{pick(lang, "Thứ tự", "Порядок")}</th>
                  <th>{pick(lang, "Số chức năng", "Операций")}</th>
                  <th>{pick(lang, "Vai trò truy cập", "Роли")}</th>
                  <th>{pick(lang, "Hiển thị", "Видимость")}</th>
                  <th className="admin-col-actions">
                    {pick(lang, "Thao tác", "Действия")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((m, idx) => (
                  <tr key={m.id}>
                    <td className="admin-col-stt">{idx + 1}</td>
                    <td>
                      <span className="admin-chip">{m.code}</span>
                    </td>
                    <td>
                      <div className="admin-post-title-cell">
                        <strong>{lang === "ru" ? m.nameRu : m.name}</strong>
                        {m.link && <small>{m.link}</small>}
                      </div>
                    </td>
                    <td>
                      <span className="admin-icon-preview">
                        <ModuleSvgIcon name={m.icon} />
                        <small>{m.icon}</small>
                      </span>
                    </td>
                    <td>
                      <strong>{m.order}</strong>
                    </td>
                    <td>
                      <Link
                        href={`/admin/operations?moduleId=${encodeURIComponent(m.id)}`}
                        className="admin-link-action"
                      >
                        {m.operationCount}{" "}
                        {pick(lang, "chức năng →", "опер. →")}
                      </Link>
                    </td>
                    <td>
                      <div className="admin-role-tags">
                        {(m.roles || []).map((r) => (
                          <span key={r.code} className="admin-chip">
                            {r.code}
                          </span>
                        ))}
                        {!m.roles?.length && (
                          <span className="admin-muted-note">
                            {pick(lang, "Công khai", "Публичный")}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={m.isShow}
                        disabled={!canManage || togglingId === m.id}
                        className={`admin-switch${m.isShow ? " is-on" : ""}`}
                        onClick={() => toggleShow(m)}
                      >
                        <span className="admin-switch-knob" />
                      </button>
                    </td>
                    <td className="admin-col-actions">
                      <div className="admin-row-menu-wrap">
                        <button
                          type="button"
                          className="admin-btn-outline is-sm"
                          onClick={() =>
                            setOpenMenuId((cur) => (cur === m.id ? null : m.id))
                          }
                        >
                          {pick(lang, "Thao tác ▾", "Действия ▾")}
                        </button>
                        {openMenuId === m.id && (
                          <div className="admin-row-menu" role="menu">
                            <Link
                              href={`/admin/operations?moduleId=${encodeURIComponent(m.id)}`}
                              className="admin-row-menu-link"
                              role="menuitem"
                            >
                              {pick(
                                lang,
                                "Danh sách chức năng",
                                "Операции модуля",
                              )}
                            </Link>
                            {canManage && (
                              <>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setFormError("");
                                    setFormModal({
                                      id: m.id,
                                      code: m.code,
                                      name: m.name,
                                      nameRu: m.nameRu,
                                      icon: m.icon,
                                      order: m.order,
                                      link: m.link,
                                      isShow: m.isShow,
                                    });
                                  }}
                                >
                                  {pick(lang, "Chỉnh sửa", "Редактировать")}
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="is-danger"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    setDeleteTarget(m);
                                  }}
                                >
                                  {pick(lang, "Xóa module", "Удалить")}
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {formModal && (
        <div className="admin-modal-backdrop" role="presentation">
          <form
            className="admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mod-form-title"
            onSubmit={handleSave}
          >
            <h3 id="mod-form-title">
              {formModal.id
                ? pick(lang, "Cập nhật Module", "Редактировать модуль")
                : pick(lang, "Thêm mới Module", "Создать модуль")}
            </h3>
            <label className="admin-field">
              <span>{pick(lang, "Mã module", "Код модуля")} *</span>
              <input
                type="text"
                required
                maxLength={60}
                value={formModal.code}
                onChange={(e) =>
                  setFormModal((p) => ({
                    ...p,
                    code: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="VD: REPORTS"
              />
            </label>
            <label className="admin-field">
              <span>{pick(lang, "Tên module (VI)", "Название (VI)")} *</span>
              <input
                type="text"
                required
                maxLength={120}
                value={formModal.name}
                onChange={(e) =>
                  setFormModal((p) => ({ ...p, name: e.target.value }))
                }
              />
            </label>
            <label className="admin-field">
              <span>{pick(lang, "Tên module (RU)", "Название (RU)")}</span>
              <input
                type="text"
                maxLength={120}
                value={formModal.nameRu}
                onChange={(e) =>
                  setFormModal((p) => ({ ...p, nameRu: e.target.value }))
                }
              />
            </label>
            <div className="admin-qbuilder-two">
              <label className="admin-field">
                <span>{pick(lang, "Biểu tượng", "Иконка")}</span>
                <select
                  value={formModal.icon}
                  onChange={(e) =>
                    setFormModal((p) => ({ ...p, icon: e.target.value }))
                  }
                >
                  {ICON_OPTIONS.map(([val, vi, ru]) => (
                    <option key={val} value={val}>
                      {pick(lang, vi, ru)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="admin-field">
                <span>{pick(lang, "Thứ tự", "Порядок")}</span>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  value={formModal.order}
                  onChange={(e) =>
                    setFormModal((p) => ({ ...p, order: e.target.value }))
                  }
                />
              </label>
            </div>
            <label className="admin-field">
              <span>{pick(lang, "Đường dẫn mặc định", "URL модуля")}</span>
              <input
                type="text"
                maxLength={250}
                value={formModal.link}
                onChange={(e) =>
                  setFormModal((p) => ({ ...p, link: e.target.value }))
                }
                placeholder="/admin/..."
              />
            </label>
            <label className="admin-check-chip">
              <input
                type="checkbox"
                checked={!!formModal.isShow}
                onChange={(e) =>
                  setFormModal((p) => ({ ...p, isShow: e.target.checked }))
                }
              />
              <span>
                {pick(
                  lang,
                  "Hiển thị trên menu điều hướng",
                  "Показывать в меню",
                )}
              </span>
            </label>
            {formError && (
              <div className="admin-alert is-error" role="alert">
                {formError}
              </div>
            )}
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-btn-outline"
                disabled={saving}
                onClick={() => setFormModal(null)}
              >
                {pick(lang, "Hủy", "Отмена")}
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={saving}
              >
                {saving
                  ? pick(lang, "Đang lưu…", "Сохраняем…")
                  : pick(lang, "Lưu module", "Сохранить")}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div className="admin-modal-backdrop" role="presentation">
          <div
            className="admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="del-mod-title"
          >
            <h3 id="del-mod-title">
              {pick(lang, "Xóa Module", "Удалить модуль")}
            </h3>
            <p>
              {pick(
                lang,
                `Bạn chắc chắn muốn xóa module "${deleteTarget.name}" (${deleteTarget.code})?`,
                `Удалить модуль «${deleteTarget.name}» (${deleteTarget.code})?`,
              )}
            </p>
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-btn-outline"
                disabled={saving}
                onClick={() => setDeleteTarget(null)}
              >
                {pick(lang, "Hủy", "Отмена")}
              </button>
              <button
                type="button"
                className="admin-btn-primary"
                disabled={saving}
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
