"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { builtInRoles, roleName } from "@/lib/shared/permissions";
import { pick } from "@/lib/shared/i18n";
import { RolePermissionsDialog, UserRoleDialog } from "./admin-role-dialogs";
import {
  AdminListBar,
  AdminSearchCard,
  AdminSearchToggleButton,
} from "./admin-list-chrome";
import { AdminTableFrame } from "./admin-table-frame";

export function AdminRolesScreen() {
  const { api, can, lang } = useTrainer();
  const canView = can("ROLE_VIEW");
  const canManage = can("ROLE_MANAGE");
  const canAssign = can("USER_UPDATE");

  const [roles, setRoles] = useState([]);
  const [search, setSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  const [openMenuCode, setOpenMenuCode] = useState(null);
  const [permTarget, setPermTarget] = useState(null);
  const [userRoleTarget, setUserRoleTarget] = useState(null);
  const [formModal, setFormModal] = useState(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (!openMenuCode) return;
    const onDoc = (e) => {
      if (!e.target.closest?.(".admin-row-menu-wrap")) setOpenMenuCode(null);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [openMenuCode]);

  const loadRoles = useCallback(async () => {
    if (!canView) return;
    setLoading((v) => v || roles.length === 0);
    setError("");
    try {
      const res = await api("/api/admin/roles", { action: "list" });
      setRoles(res.roles || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, canView]);

  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  const counts = useMemo(
    () => ({
      all: roles.length,
      active: roles.filter((r) => r.active !== false).length,
      inactive: roles.filter((r) => r.active === false).length,
    }),
    [roles],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return roles.filter((r) => {
      if (activeTab === "active" && r.active === false) return false;
      if (activeTab === "inactive" && r.active !== false) return false;
      if (q) {
        const display = roleName(r, lang).toLowerCase();
        if (
          !r.code.toLowerCase().includes(q) &&
          !r.name.toLowerCase().includes(q) &&
          !display.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [activeTab, lang, roles, search]);

  async function toggleActive(role) {
    setError("");
    setBanner("");
    try {
      await api("/api/admin/roles", {
        action: "update",
        code: role.code,
        name: role.name,
        active: role.active === false,
        permissions: role.permissions || [],
      });
      window.dispatchEvent(new CustomEvent("russo-admin-menu-refresh"));
      setBanner(
        role.active === false
          ? pick(lang, `Đã kích hoạt vai trò ${role.code}.`, "Роль активна.")
          : pick(
              lang,
              `Đã ngưng hiệu lực vai trò ${role.code}.`,
              "Роль отключена.",
            ),
      );
      await loadRoles();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveForm(e) {
    e.preventDefault();
    if (!formModal) return;
    setSaving(true);
    setFormError("");
    setBanner("");
    try {
      if (formModal.mode === "create") {
        await api("/api/admin/roles", {
          action: "create",
          name: formModal.name.trim(),
          permissions: [],
        });
        setBanner(pick(lang, "Đã tạo vai trò mới.", "Роль создана."));
      } else {
        await api("/api/admin/roles", {
          action: "update",
          code: formModal.code,
          name: formModal.name.trim(),
          active: formModal.active !== false,
          permissions: formModal.permissions || [],
        });
        setBanner(pick(lang, "Đã cập nhật vai trò.", "Роль обновлена."));
      }
      window.dispatchEvent(new CustomEvent("russo-admin-menu-refresh"));
      setFormModal(null);
      await loadRoles();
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
      await api("/api/admin/roles", {
        action: "delete",
        code: deleteTarget.code,
      });
      window.dispatchEvent(new CustomEvent("russo-admin-menu-refresh"));
      setDeleteTarget(null);
      setBanner(pick(lang, "Đã xóa vai trò.", "Роль удалена."));
      await loadRoles();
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
        <h1>
          {pick(lang, "Không có quyền xem Vai trò & User-Role", "Нет доступа")}
        </h1>
      </section>
    );
  }

  const activeFilterCount = [
    search.trim(),
    activeTab !== "all" ? activeTab : "",
  ].filter(Boolean).length;

  return (
    <div className="admin-page-stack">
      <AdminListBar
        title={pick(
          lang,
          "Vai trò & Phân quyền (User-Role)",
          "Роли и права доступа",
        )}
        badge={`${roles.length} ${pick(lang, "vai trò", "ролей")}`}
        lang={lang}
      >
        <AdminSearchToggleButton
          open={showSearch}
          onToggle={() => setShowSearch((v) => !v)}
          activeCount={activeFilterCount}
          lang={lang}
        />
        <Link href="/admin/modules" className="admin-btn-outline">
          {pick(lang, "Module & Menu →", "Модули и меню →")}
        </Link>
        {canManage && (
          <button
            type="button"
            className="admin-btn-primary"
            onClick={() => {
              setFormError("");
              setFormModal({ mode: "create", name: "" });
            }}
          >
            + {pick(lang, "Thêm mới", "Создать роль")}
          </button>
        )}
      </AdminListBar>

      <AdminSearchCard
        open={showSearch}
        lang={lang}
        onSubmit={() => loadRoles()}
        onReset={() => {
          setSearch("");
          setActiveTab("all");
        }}
      >
        <label className="admin-horiz-field">
          <span>{pick(lang, "Từ khóa", "Поиск")}</span>
          <input
            type="search"
            maxLength={100}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={pick(
              lang,
              "Mã vai trò hoặc tên nhóm quyền…",
              "Код или название роли…",
            )}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Hiệu lực", "Статус")}</span>
          <select
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value)}
          >
            <option value="all">
              {pick(lang, "-- Tất cả --", "-- Все --")}
            </option>
            <option value="active">
              {pick(lang, "Đang kích hoạt", "Активные")}
            </option>
            <option value="inactive">
              {pick(lang, "Ngưng hiệu lực", "Отключённые")}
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
          <button type="button" className="admin-btn-link" onClick={loadRoles}>
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </div>
      )}

      <section className="admin-card admin-panel-card">
        <div className="admin-panel-top">
          <div className="admin-underline-tabs" role="tablist">
            {[
              ["all", "Tất cả", "Все", counts.all],
              ["active", "Đang kích hoạt", "Активные", counts.active],
              ["inactive", "Ngưng hiệu lực", "Отключённые", counts.inactive],
            ].map(([id, vi, ru, count]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                className={`admin-underline-tab${activeTab === id ? " active" : ""}`}
                onClick={() => setActiveTab(id)}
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
                onClick={() => setSearch("")}
              >
                {pick(lang, `Từ khóa: "${search.trim()}" ×`, `Поиск ×`)}
              </button>
            </div>
          )}
        </div>

        {loading && !roles.length ? (
          <div className="admin-table-skeleton" aria-busy="true">
            {pick(lang, "Đang tải danh sách vai trò…", "Загрузка ролей…")}
          </div>
        ) : (
          <AdminTableFrame>
            <table className="admin-table admin-table-bordered">
              <thead>
                <tr>
                  <th className="admin-col-stt">STT</th>
                  <th>{pick(lang, "Mã vai trò", "Код роли")}</th>
                  <th>{pick(lang, "Tên nhóm quyền", "Название")}</th>
                  <th>{pick(lang, "Số quyền", "Прав")}</th>
                  <th>
                    {pick(lang, "Tài khoản (User-Role)", "Пользователей")}
                  </th>
                  <th>{pick(lang, "Hiệu lực", "Статус")}</th>
                  <th className="admin-col-actions">
                    {pick(lang, "Thao tác", "Действия")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((role, idx) => {
                  const builtIn = Object.hasOwn(builtInRoles, role.code);
                  const isActive = role.active !== false;
                  return (
                    <tr key={role.code}>
                      <td className="admin-col-stt">{idx + 1}</td>
                      <td>
                        <span className="admin-chip">{role.code}</span>
                      </td>
                      <td>
                        <div className="admin-post-title-cell">
                          <strong>{roleName(role, lang)}</strong>
                          {builtIn && (
                            <small>
                              {pick(lang, "Vai trò hệ thống", "Системная роль")}
                            </small>
                          )}
                        </div>
                      </td>
                      <td>
                        <strong>{(role.permissions || []).length}</strong>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="admin-btn-outline is-sm"
                          onClick={() => setUserRoleTarget(role)}
                        >
                          {role.userCount ?? 0}{" "}
                          {pick(lang, "tài khoản", "акк.")}
                        </button>
                      </td>
                      <td>
                        <span
                          className={`admin-status-pill ${isActive ? "is-success" : "is-muted"}`}
                        >
                          {isActive
                            ? pick(lang, "Kích hoạt", "Активна")
                            : pick(lang, "Ngưng hiệu lực", "Отключена")}
                        </span>
                      </td>
                      <td className="admin-col-actions">
                        <div className="admin-row-menu-wrap">
                          <button
                            type="button"
                            className="admin-btn-outline is-sm"
                            onClick={() =>
                              setOpenMenuCode((cur) =>
                                cur === role.code ? null : role.code,
                              )
                            }
                          >
                            {pick(lang, "Thao tác ▾", "Действия ▾")}
                          </button>
                          {openMenuCode === role.code && (
                            <div className="admin-row-menu" role="menu">
                              {canManage && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuCode(null);
                                    setPermTarget(role);
                                  }}
                                >
                                  {pick(
                                    lang,
                                    "Thiết lập quyền",
                                    "Настроить права",
                                  )}
                                </button>
                              )}
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuCode(null);
                                  setUserRoleTarget(role);
                                }}
                              >
                                {pick(
                                  lang,
                                  "Danh sách tài khoản",
                                  "Пользователи роли",
                                )}
                              </button>
                              {canManage && role.code !== "admin" && (
                                <>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuCode(null);
                                      setFormError("");
                                      setFormModal({
                                        mode: "edit",
                                        code: role.code,
                                        name: role.name,
                                        active: role.active,
                                        permissions: role.permissions,
                                      });
                                    }}
                                  >
                                    {pick(lang, "Đổi tên", "Переименовать")}
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuCode(null);
                                      toggleActive(role);
                                    }}
                                  >
                                    {isActive
                                      ? pick(
                                          lang,
                                          "Ngưng hiệu lực",
                                          "Отключить",
                                        )
                                      : pick(lang, "Kích hoạt", "Активировать")}
                                  </button>
                                  {!builtIn && (
                                    <button
                                      type="button"
                                      role="menuitem"
                                      className="is-danger"
                                      onClick={() => {
                                        setOpenMenuCode(null);
                                        setDeleteTarget(role);
                                      }}
                                    >
                                      {pick(lang, "Xóa vai trò", "Удалить")}
                                    </button>
                                  )}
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
      </section>

      {permTarget && (
        <RolePermissionsDialog
          role={permTarget}
          api={api}
          lang={lang}
          onClose={() => setPermTarget(null)}
          onSaved={async () => {
            setBanner(
              pick(
                lang,
                `Đã cập nhật quyền cho vai trò ${permTarget.code}.`,
                `Права роли ${permTarget.code} обновлены.`,
              ),
            );
            await loadRoles();
          }}
        />
      )}

      {userRoleTarget && (
        <UserRoleDialog
          role={userRoleTarget}
          canAssign={canAssign}
          api={api}
          lang={lang}
          onClose={() => setUserRoleTarget(null)}
          onChanged={loadRoles}
        />
      )}

      {formModal && (
        <div className="admin-modal-backdrop" role="presentation">
          <form
            className="admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-form-title"
            onSubmit={handleSaveForm}
          >
            <h3 id="role-form-title">
              {formModal.mode === "create"
                ? pick(lang, "Thêm vai trò mới", "Создать роль")
                : pick(lang, "Đổi tên vai trò", "Переименовать роль")}
            </h3>
            <label className="admin-field">
              <span>{pick(lang, "Tên vai trò", "Название роли")} *</span>
              <input
                type="text"
                required
                maxLength={60}
                value={formModal.name}
                onChange={(e) =>
                  setFormModal((p) => ({ ...p, name: e.target.value }))
                }
              />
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
                  : pick(lang, "Lưu lại", "Сохранить")}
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
            aria-labelledby="del-role-title"
          >
            <h3 id="del-role-title">
              {pick(lang, "Xóa vai trò", "Удалить роль")}
            </h3>
            <p>
              {pick(
                lang,
                `Bạn chắc chắn muốn xóa vai trò "${roleName(deleteTarget, lang)}" (${deleteTarget.code})?`,
                `Удалить роль «${roleName(deleteTarget, lang)}» (${deleteTarget.code})?`,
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
