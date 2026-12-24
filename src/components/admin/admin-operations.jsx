"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { allPermissions } from "@/lib/shared/permissions";
import { pick } from "@/lib/shared/i18n";
import {
  AdminListBar,
  AdminSearchCard,
  AdminSearchToggleButton,
} from "./admin-list-chrome";
import { AdminTableFrame } from "./admin-table-frame";

const emptyOp = (defaultMod = "") => ({
  id: null,
  moduleId: defaultMod,
  code: "",
  name: "",
  nameRu: "",
  url: "/admin/",
  permissionCode: "",
  order: 1,
  isShow: true,
});

export function AdminOperationsScreen() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { api, can, lang } = useTrainer();
  const canView = can("ROLE_VIEW");
  const canManage = can("ROLE_MANAGE");

  const [moduleId, setModuleId] = useState(searchParams.get("moduleId") || "");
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
    setModuleId(searchParams.get("moduleId") || "");
  }, [searchParams]);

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

  const loadOperations = useCallback(async () => {
    if (!canView) return;
    setLoading((v) => v || !data);
    setError("");
    try {
      const res = await api("/api/admin/operations", {
        action: "list",
        moduleId: moduleId || undefined,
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
  }, [api, canView, debouncedSearch, moduleId, showTab]);

  useEffect(() => {
    loadOperations();
  }, [loadOperations]);

  function notifyMenuChanged() {
    window.dispatchEvent(new CustomEvent("russo-admin-menu-refresh"));
  }

  function selectModule(nextId) {
    setModuleId(nextId);
    router.replace(
      nextId
        ? `/admin/operations?moduleId=${encodeURIComponent(nextId)}`
        : "/admin/operations",
    );
  }

  async function toggleShow(op) {
    setTogglingId(op.id);
    setError("");
    setBanner("");
    try {
      await api("/api/admin/operations", { action: "toggle", id: op.id });
      notifyMenuChanged();
      setBanner(
        pick(
          lang,
          `Đã cập nhật hiển thị chức năng "${op.name}".`,
          `Видимость операции «${op.name}» обновлена.`,
        ),
      );
      await loadOperations();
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
      await api("/api/admin/operations", {
        action: isEdit ? "update" : "create",
        ...(isEdit ? { id: formModal.id } : {}),
        moduleId: formModal.moduleId,
        code: formModal.code,
        name: formModal.name,
        nameRu: formModal.nameRu,
        url: formModal.url,
        permissionCode: formModal.permissionCode,
        order: Number(formModal.order) || 1,
        isShow: !!formModal.isShow,
      });
      notifyMenuChanged();
      setFormModal(null);
      setBanner(
        isEdit
          ? pick(lang, "Đã cập nhật chức năng.", "Операция обновлена.")
          : pick(lang, "Đã thêm chức năng mới.", "Операция создана."),
      );
      await loadOperations();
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
      await api("/api/admin/operations", {
        action: "delete",
        id: deleteTarget.id,
      });
      notifyMenuChanged();
      setDeleteTarget(null);
      setBanner(pick(lang, "Đã xóa chức năng.", "Операция удалена."));
      await loadOperations();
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
        <h1>{pick(lang, "Không có quyền xem Chức năng", "Нет доступа")}</h1>
      </section>
    );
  }

  const rows = data?.rows || [];
  const modules = data?.modules || [];
  const summary = data?.summary || { total: 0, visible: 0, hidden: 0 };
  const selectedMod = modules.find((m) => m.id === moduleId);
  const activeFilterCount = [
    search.trim(),
    moduleId,
    showTab !== "all" ? showTab : "",
  ].filter(Boolean).length;

  return (
    <div className="admin-page-stack">
      <AdminListBar
        title={
          selectedMod
            ? `${pick(lang, "Quản lý Chức năng", "Операции")} — ${selectedMod.name}`
            : pick(lang, "Quản lý Chức năng", "Управление операциями")
        }
        badge={`${summary.total} ${pick(lang, "chức năng", "операций")}`}
        lang={lang}
      >
        <AdminSearchToggleButton
          open={showSearch}
          onToggle={() => setShowSearch((v) => !v)}
          activeCount={activeFilterCount}
          lang={lang}
        />
        <Link href="/admin/modules" className="admin-btn-outline">
          ← {pick(lang, "Quản lý Module", "Модули")}
        </Link>
        {canManage && (
          <button
            type="button"
            className="admin-btn-primary"
            onClick={() => {
              setFormError("");
              setFormModal(emptyOp(moduleId || modules[0]?.id || ""));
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
          loadOperations();
        }}
        onReset={() => {
          setSearch("");
          setDebouncedSearch("");
          setShowTab("all");
          if (moduleId) selectModule("");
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
              "Mã chức năng, tên, URL hoặc mã quyền…",
              "Код, название, URL или право…",
            )}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Module", "Модуль")}</span>
          <select
            value={moduleId}
            onChange={(e) => selectModule(e.target.value)}
          >
            <option value="">
              {pick(lang, "-- Tất cả Module --", "-- Все модули --")}
            </option>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.code})
              </option>
            ))}
          </select>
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
            onClick={loadOperations}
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

          {!showSearch && (search.trim() || moduleId) && (
            <div className="admin-panel-top-right">
              {selectedMod && (
                <button
                  type="button"
                  className="admin-active-filter-chip"
                  onClick={() => selectModule("")}
                >
                  {selectedMod.name} ×
                </button>
              )}
              {search.trim() && (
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
              )}
            </div>
          )}
        </div>

        {loading && !data ? (
          <div className="admin-table-skeleton" aria-busy="true">
            {pick(lang, "Đang tải danh sách chức năng…", "Загрузка операций…")}
          </div>
        ) : !rows.length ? (
          <div className="admin-empty-mini">
            <p>
              {pick(
                lang,
                "Không có chức năng phù hợp.",
                "Операции не найдены.",
              )}
            </p>
          </div>
        ) : (
          <AdminTableFrame>
            <table className="admin-table admin-table-bordered">
              <thead>
                <tr>
                  <th className="admin-col-stt">STT</th>
                  <th>{pick(lang, "Mã chức năng", "Код")}</th>
                  <th>{pick(lang, "Tên chức năng", "Название")}</th>
                  <th>{pick(lang, "Module", "Модуль")}</th>
                  <th>{pick(lang, "Đường dẫn", "URL")}</th>
                  <th>{pick(lang, "Quyền gắn kết", "Код права")}</th>
                  <th>{pick(lang, "Thứ tự", "Порядок")}</th>
                  <th>{pick(lang, "Hiển thị", "Видимость")}</th>
                  <th className="admin-col-actions">
                    {pick(lang, "Thao tác", "Действия")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((op, idx) => (
                  <tr key={op.id}>
                    <td className="admin-col-stt">{idx + 1}</td>
                    <td>
                      <span className="admin-chip">{op.code}</span>
                    </td>
                    <td>
                      <strong>{lang === "ru" ? op.nameRu : op.name}</strong>
                    </td>
                    <td>{op.moduleName}</td>
                    <td>
                      <code>{op.url || "—"}</code>
                    </td>
                    <td>
                      {op.permissionCode ? (
                        <span className="admin-chip">{op.permissionCode}</span>
                      ) : (
                        <span className="admin-muted-note">
                          {pick(lang, "Công khai", "Публичный")}
                        </span>
                      )}
                    </td>
                    <td>
                      <strong>{op.order}</strong>
                    </td>
                    <td>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={op.isShow}
                        disabled={!canManage || togglingId === op.id}
                        className={`admin-switch${op.isShow ? " is-on" : ""}`}
                        onClick={() => toggleShow(op)}
                      >
                        <span className="admin-switch-knob" />
                      </button>
                    </td>
                    <td className="admin-col-actions">
                      {canManage ? (
                        <div className="admin-row-menu-wrap">
                          <button
                            type="button"
                            className="admin-btn-outline is-sm"
                            onClick={() =>
                              setOpenMenuId((cur) =>
                                cur === op.id ? null : op.id,
                              )
                            }
                          >
                            {pick(lang, "Thao tác ▾", "Действия ▾")}
                          </button>
                          {openMenuId === op.id && (
                            <div className="admin-row-menu" role="menu">
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setFormError("");
                                  setFormModal({
                                    id: op.id,
                                    moduleId: op.moduleId,
                                    code: op.code,
                                    name: op.name,
                                    nameRu: op.nameRu,
                                    url: op.url,
                                    permissionCode: op.permissionCode || "",
                                    order: op.order,
                                    isShow: op.isShow,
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
                                  setDeleteTarget(op);
                                }}
                              >
                                {pick(lang, "Xóa chức năng", "Удалить")}
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </AdminTableFrame>
        )}
      </section>

      {formModal && (
        <div className="admin-modal-backdrop" role="presentation">
          <form
            className="admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="op-form-title"
            onSubmit={handleSave}
          >
            <h3 id="op-form-title">
              {formModal.id
                ? pick(lang, "Cập nhật Chức năng", "Редактировать операцию")
                : pick(lang, "Thêm mới Chức năng", "Создать операцию")}
            </h3>
            <label className="admin-field">
              <span>{pick(lang, "Thuộc Module", "Модуль")} *</span>
              <select
                required
                value={formModal.moduleId}
                onChange={(e) =>
                  setFormModal((p) => ({ ...p, moduleId: e.target.value }))
                }
              >
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.code})
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              <span>{pick(lang, "Mã chức năng", "Код")} *</span>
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
                placeholder="VD: USER_LIST"
              />
            </label>
            <label className="admin-field">
              <span>{pick(lang, "Tên hiển thị (VI)", "Название (VI)")} *</span>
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
              <span>{pick(lang, "Tên hiển thị (RU)", "Название (RU)")}</span>
              <input
                type="text"
                maxLength={120}
                value={formModal.nameRu}
                onChange={(e) =>
                  setFormModal((p) => ({ ...p, nameRu: e.target.value }))
                }
              />
            </label>
            <label className="admin-field">
              <span>{pick(lang, "Đường dẫn (URL)", "URL")} *</span>
              <input
                type="text"
                required
                maxLength={250}
                value={formModal.url}
                onChange={(e) =>
                  setFormModal((p) => ({ ...p, url: e.target.value }))
                }
              />
            </label>
            <div className="admin-qbuilder-two">
              <label className="admin-field">
                <span>{pick(lang, "Quyền kiểm tra", "Код права")}</span>
                <select
                  value={formModal.permissionCode}
                  onChange={(e) =>
                    setFormModal((p) => ({
                      ...p,
                      permissionCode: e.target.value,
                    }))
                  }
                >
                  <option value="">
                    {pick(
                      lang,
                      "-- Công khai (không chặn) --",
                      "-- Публичный --",
                    )}
                  </option>
                  {allPermissions.map((code) => (
                    <option key={code} value={code}>
                      {code}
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
            <label className="admin-check-chip">
              <input
                type="checkbox"
                checked={!!formModal.isShow}
                onChange={(e) =>
                  setFormModal((p) => ({ ...p, isShow: e.target.checked }))
                }
              />
              <span>
                {pick(lang, "Hiển thị trên menu", "Показывать в меню")}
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
                  : pick(lang, "Lưu chức năng", "Сохранить")}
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
            aria-labelledby="del-op-title"
          >
            <h3 id="del-op-title">
              {pick(lang, "Xóa Chức năng", "Удалить операцию")}
            </h3>
            <p>
              {pick(
                lang,
                `Bạn chắc chắn muốn xóa chức năng "${deleteTarget.name}" (${deleteTarget.code})?`,
                `Удалить операцию «${deleteTarget.name}» (${deleteTarget.code})?`,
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
