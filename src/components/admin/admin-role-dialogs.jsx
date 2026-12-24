"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { UserAvatarBadge } from "@/components/layout/user-menu";
import {
  TEACHER_RESTRICTED_PERMISSIONS,
  isTeacherRoleCode,
  modules,
  roleName,
} from "@/lib/shared/permissions";
import { pick } from "@/lib/shared/i18n";
import { UserStatusBadge } from "./admin-status-badge";
import { AdminTableFrame } from "./admin-table-frame";

export function RolePermissionsDialog({ role, onClose, onSaved, api, lang }) {
  const [selected, setSelected] = useState(
    () => new Set(role.permissions || []),
  );
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isBuiltInAdmin = role.code === "admin";
  const isTeacherRole = isTeacherRoleCode(role.code);

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return modules;
    return modules
      .map((mod) => {
        const modMatch =
          mod.code.toLowerCase().includes(q) ||
          mod.name[0].toLowerCase().includes(q) ||
          mod.name[1].toLowerCase().includes(q);
        if (modMatch) return mod;
        const ops = mod.operations.filter(
          ([code, vi, ru]) =>
            code.toLowerCase().includes(q) ||
            vi.toLowerCase().includes(q) ||
            ru.toLowerCase().includes(q),
        );
        return { ...mod, operations: ops };
      })
      .filter((mod) => mod.operations.length > 0);
  }, [search]);

  const allShownCodes = useMemo(
    () =>
      filteredModules
        .flatMap((mod) => mod.operations.map(([code]) => code))
        .filter(
          (code) =>
            !isTeacherRole || !TEACHER_RESTRICTED_PERMISSIONS.includes(code),
        ),
    [filteredModules, isTeacherRole],
  );

  function setMany(codes, checked) {
    setSelected((old) => {
      const next = new Set(old);
      for (const c of codes) {
        if (isTeacherRole && TEACHER_RESTRICTED_PERMISSIONS.includes(c)) {
          next.delete(c);
          continue;
        }
        if (checked) next.add(c);
        else next.delete(c);
      }
      return next;
    });
  }

  async function handleSave() {
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/roles", {
        action: "update",
        code: role.code,
        name: role.name,
        active: role.active !== false,
        permissions: [...selected],
      });
      window.dispatchEvent(new CustomEvent("russo-admin-menu-refresh"));
      await onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const shownCount = allShownCodes.filter((c) => selected.has(c)).length;
  const allShownChecked =
    allShownCodes.length > 0 && shownCount === allShownCodes.length;

  return (
    <div className="admin-modal-backdrop" role="presentation">
      <div
        className="admin-modal-card is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="role-perm-title"
      >
        <div className="admin-dialog-top">
          <div>
            <span className="admin-eyebrow">
              {pick(
                lang,
                "THIẾT LẬP QUYỀN (ROLE - OPERATION)",
                "НАСТРОЙКА ПРАВ",
              )}
            </span>
            <h3 id="role-perm-title">
              {roleName(role, lang)}{" "}
              <span className="admin-chip">{role.code}</span>
            </h3>
          </div>
          <button
            type="button"
            className="admin-btn-outline is-sm"
            onClick={onClose}
          >
            {pick(lang, "Đóng", "Закрыть")}
          </button>
        </div>

        {isBuiltInAdmin && (
          <div className="admin-alert is-warning">
            {pick(
              lang,
              "Vai trò ADMIN hệ thống được bảo vệ cố định quyền vận hành chuẩn.",
              "Системная роль ADMIN защищена от изменения.",
            )}
          </div>
        )}
        {isTeacherRole && (
          <div className="admin-alert is-warning">
            {pick(
              lang,
              "Vai trò giáo viên không được cấp các quyền Tài khoản (USERS) và Phân quyền (ROLES) — chỉ quản lý lớp học và giao bài tập.",
              "Роль преподавателя не может получать права на аккаунты и роли — только управление классами и заданиями.",
            )}
          </div>
        )}

        <div className="admin-users-toolbar">
          <div className="admin-live-search">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={pick(
                lang,
                "Tìm theo tên / mã module hoặc chức năng…",
                "Поиск модуля или операции…",
              )}
            />
          </div>
          {!isBuiltInAdmin && (
            <label className="admin-check-chip">
              <input
                type="checkbox"
                checked={allShownChecked}
                onChange={(e) => setMany(allShownCodes, e.target.checked)}
              />
              <span>
                {pick(
                  lang,
                  `Chọn tất cả (${selected.size})`,
                  `Выбрать все (${selected.size})`,
                )}
              </span>
            </label>
          )}
        </div>

        <div className="admin-perm-tree">
          {filteredModules.map((mod) => {
            const modCodes = mod.operations.map(([c]) => c);
            const modRestricted =
              isTeacherRole &&
              modCodes.every((c) => TEACHER_RESTRICTED_PERMISSIONS.includes(c));
            const checkedInMod = modCodes.filter((c) => selected.has(c)).length;
            const modAll =
              modCodes.length > 0 && checkedInMod === modCodes.length;
            return (
              <div key={mod.code} className="admin-perm-module-card">
                <div className="admin-perm-module-head">
                  <label className="admin-perm-module-title">
                    <input
                      type="checkbox"
                      disabled={isBuiltInAdmin || modRestricted}
                      checked={modAll}
                      onChange={(e) => setMany(modCodes, e.target.checked)}
                    />
                    <strong>{pick(lang, ...mod.name)}</strong>
                    <span className="admin-chip">{mod.code}</span>
                  </label>
                  <span className="admin-muted-note">
                    {checkedInMod}/{modCodes.length}
                  </span>
                </div>
                <div className="admin-perm-ops-grid">
                  {mod.operations.map(([code, vi, ru]) => {
                    const opLocked =
                      isBuiltInAdmin ||
                      (isTeacherRole &&
                        TEACHER_RESTRICTED_PERMISSIONS.includes(code));
                    return (
                      <label key={code} className="admin-perm-op-item">
                        <input
                          type="checkbox"
                          disabled={opLocked}
                          checked={selected.has(code)}
                          onChange={(e) => setMany([code], e.target.checked)}
                        />
                        <span>
                          <strong>{pick(lang, vi, ru)}</strong>
                          <small>{code}</small>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {error && (
          <div className="admin-alert is-error" role="alert">
            {error}
          </div>
        )}

        <div className="admin-modal-actions">
          <button
            type="button"
            className="admin-btn-outline"
            disabled={busy}
            onClick={onClose}
          >
            {pick(lang, "Đóng", "Закрыть")}
          </button>
          {!isBuiltInAdmin && (
            <button
              type="button"
              className="admin-btn-primary"
              disabled={busy}
              onClick={handleSave}
            >
              {busy
                ? pick(lang, "Đang lưu…", "Сохраняем…")
                : pick(lang, "Lưu phân quyền", "Сохранить права")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function UserRoleDialog({
  role,
  canAssign,
  onClose,
  onChanged,
  api,
  lang,
}) {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [pickUserId, setPickUserId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  const loadRoleUsers = useCallback(async () => {
    setError("");
    try {
      const res = await api("/api/admin/roles", {
        action: "users",
        code: role.code,
      });
      setData(res);
      if (res.availableUsers?.length) {
        setPickUserId((old) =>
          res.availableUsers.some((u) => u.id === old)
            ? old
            : res.availableUsers[0].id,
        );
      } else {
        setPickUserId("");
      }
    } catch (err) {
      setError(err.message);
    }
  }, [api, role.code]);

  useEffect(() => {
    loadRoleUsers();
  }, [loadRoleUsers]);

  const filtered = useMemo(() => {
    const list = data?.assignedUsers || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((u) =>
      [u.username, u.fullName, u.email, u.phone]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(q)),
    );
  }, [data?.assignedUsers, search]);

  async function assign(userId, mode) {
    if (!userId) return;
    setBusy(true);
    setError("");
    setBanner("");
    try {
      await api("/api/admin/roles", {
        action: "assign",
        code: role.code,
        userId,
        mode,
      });
      setBanner(
        mode === "add"
          ? pick(lang, "Đã gán vai trò cho tài khoản.", "Роль назначена.")
          : pick(lang, "Đã gỡ vai trò khỏi tài khoản.", "Роль снята."),
      );
      await loadRoleUsers();
      await onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const available = data?.availableUsers || [];

  return (
    <div className="admin-modal-backdrop" role="presentation">
      <div
        className="admin-modal-card is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-role-title"
      >
        <div className="admin-dialog-top">
          <div>
            <span className="admin-eyebrow">
              {pick(
                lang,
                "PHÂN CÔNG NGƯỜI DÙNG (USER - ROLE)",
                "ПОЛЬЗОВАТЕЛИ РОЛИ",
              )}
            </span>
            <h3 id="user-role-title">
              {roleName(role, lang)}{" "}
              <span className="admin-chip">{role.code}</span>
            </h3>
          </div>
          <button
            type="button"
            className="admin-btn-outline is-sm"
            onClick={onClose}
          >
            {pick(lang, "Đóng", "Закрыть")}
          </button>
        </div>

        {canAssign && available.length > 0 && (
          <div className="admin-inline-form">
            <select
              value={pickUserId}
              onChange={(e) => setPickUserId(e.target.value)}
            >
              {available.map((u) => (
                <option key={u.id} value={u.id}>
                  @{u.username}
                  {u.fullName ? ` · ${u.fullName}` : ""}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="admin-btn-primary is-sm"
              disabled={busy || !pickUserId}
              onClick={() => assign(pickUserId, "add")}
            >
              + {pick(lang, "Gán vào vai trò", "Назначить")}
            </button>
          </div>
        )}

        <div className="admin-live-search">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={pick(
              lang,
              "Tìm tài khoản trong vai trò…",
              "Поиск пользователя в роли…",
            )}
          />
        </div>

        {banner && (
          <div className="admin-alert is-success" role="status">
            {banner}
          </div>
        )}
        {error && (
          <div className="admin-alert is-error" role="alert">
            {error}
          </div>
        )}

        <AdminTableFrame>
          <table className="admin-table admin-table-bordered">
            <thead>
              <tr>
                <th className="admin-col-stt">STT</th>
                <th>{pick(lang, "Tài khoản", "Аккаунт")}</th>
                <th>Email</th>
                <th>{pick(lang, "Trạng thái", "Статус")}</th>
                {canAssign && (
                  <th className="admin-col-actions">
                    {pick(lang, "Thao tác", "Действия")}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {!filtered.length ? (
                <tr>
                  <td colSpan={canAssign ? 5 : 4} className="admin-muted-note">
                    {pick(
                      lang,
                      "Chưa có tài khoản nào thuộc vai trò này.",
                      "Нет пользователей с этой ролью.",
                    )}
                  </td>
                </tr>
              ) : (
                filtered.map((u, idx) => (
                  <tr key={u.id}>
                    <td className="admin-col-stt">{idx + 1}</td>
                    <td>
                      <div className="admin-user-cell">
                        <UserAvatarBadge profile={u} user={u} size="sm" />
                        <div>
                          <strong>{u.fullName || u.username}</strong>
                          <small>@{u.username}</small>
                        </div>
                      </div>
                    </td>
                    <td>{u.email || "—"}</td>
                    <td>
                      <UserStatusBadge user={u} lang={lang} />
                    </td>
                    {canAssign && (
                      <td className="admin-col-actions">
                        <button
                          type="button"
                          className="admin-btn-text-danger"
                          disabled={busy}
                          onClick={() => assign(u.id, "remove")}
                        >
                          {pick(lang, "Gỡ vai trò", "Убрать")}
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </AdminTableFrame>
      </div>
    </div>
  );
}
