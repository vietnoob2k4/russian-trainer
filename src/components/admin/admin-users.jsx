"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { Pagination } from "@/components/ui/pagination";
import { UserAvatarBadge } from "@/components/layout/user-menu";
import { roleName } from "@/lib/shared/permissions";
import { formatDate } from "@/lib/client/constants";
import { pick } from "@/lib/shared/i18n";
import { UserStatusBadge } from "./admin-status-badge";
import { AdminUserDialog } from "./admin-user-dialog";
import {
  AdminListBar,
  AdminSearchCard,
  AdminSearchToggleButton,
} from "./admin-list-chrome";
import { AdminTableFrame } from "./admin-table-frame";

const LEVEL_OPTIONS = ["A1", "A2", "B1", "B2", "C1", "C2"];

export function AdminUsersScreen() {
  const { user: actor, api, can, lang, navigate } = useTrainer();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showSearchCard, setShowSearchCard] = useState(false);

  const [liveSearch, setLiveSearch] = useState("");
  const [advForm, setAdvForm] = useState({
    fullName: "",
    username: "",
    email: "",
    role: "",
    status: "all",
    targetLevel: "",
  });
  const [debouncedQuery, setDebouncedQuery] = useState({
    search: "",
    fullName: "",
    username: "",
    email: "",
    role: "",
    status: "all",
    targetLevel: "",
  });
  const [tab, setTab] = useState("all");
  const [sort, setSort] = useState("NEWEST");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(0);

  const [selectedUser, setSelectedUser] = useState(null);
  const [openActionId, setOpenActionId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    username: "",
    password: "",
    roles: [],
  });
  const [createError, setCreateError] = useState("");
  const [createBusy, setCreateBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [banner, setBanner] = useState("");
  const reqSeq = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(0);
      setDebouncedQuery({
        search: liveSearch,
        ...advForm,
      });
    }, 220);
    return () => clearTimeout(timer);
  }, [liveSearch, advForm]);

  useEffect(() => {
    if (!openActionId) return;
    const closeMenu = () => setOpenActionId(null);
    document.addEventListener("click", closeMenu);
    return () => document.removeEventListener("click", closeMenu);
  }, [openActionId]);

  const loadUsers = useCallback(async () => {
    const seq = ++reqSeq.current;
    setLoading(true);
    setLoadError("");
    try {
      const res = await api("/api/admin/users", {
        action: "list",
        search: debouncedQuery.search,
        fullName: debouncedQuery.fullName,
        username: debouncedQuery.username,
        email: debouncedQuery.email,
        role: debouncedQuery.role,
        status: debouncedQuery.status,
        targetLevel: debouncedQuery.targetLevel,
        tab,
        sort,
        offset: page * pageSize,
        limit: pageSize,
      });
      if (seq !== reqSeq.current) return;
      setData(res);
      setSelectedUser((prev) =>
        prev ? res.rows.find((u) => u.id === prev.id) || prev : null,
      );
    } catch (err) {
      if (seq !== reqSeq.current) return;
      setLoadError(err.message);
    } finally {
      if (seq === reqSeq.current) setLoading(false);
    }
  }, [api, debouncedQuery, page, pageSize, sort, tab]);

  useEffect(() => {
    if (can("USER_VIEW")) loadUsers();
    else setLoading(false);
  }, [can, loadUsers]);

  function resetAllFilters() {
    setLiveSearch("");
    setAdvForm({
      fullName: "",
      username: "",
      email: "",
      role: "",
      status: "all",
      targetLevel: "",
    });
    setPage(0);
  }

  async function handleExportUsers() {
    setExporting(true);
    setLoadError("");
    try {
      const res = await api("/api/admin/users", {
        action: "export",
        search: debouncedQuery.search,
        fullName: debouncedQuery.fullName,
        username: debouncedQuery.username,
        email: debouncedQuery.email,
        role: debouncedQuery.role,
        status: debouncedQuery.status,
        targetLevel: debouncedQuery.targetLevel,
        tab,
        sort,
      });
      const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename || "russo-users.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setExporting(false);
    }
  }

  async function handleToggleLock(u) {
    if (actor?.id === u.id) return;
    const actionLabel = u.disabled
      ? pick(lang, "mở khóa", "разблокировать")
      : pick(lang, "khóa", "заблокировать");
    if (
      !window.confirm(
        pick(
          lang,
          `Bạn có chắc muốn ${actionLabel} tài khoản @${u.username}?`,
          `Вы уверены, что хотите ${actionLabel} аккаунт @${u.username}?`,
        ),
      )
    ) {
      return;
    }
    try {
      await api("/api/admin/users", {
        action: "update",
        id: u.id,
        roles: (u.roles || []).map((r) => r.code),
        disabled: !u.disabled,
      });
      setBanner(
        u.disabled
          ? pick(
              lang,
              `Đã mở khóa @${u.username}.`,
              `Аккаунт @${u.username} разблокирован.`,
            )
          : pick(
              lang,
              `Đã khóa @${u.username}.`,
              `Аккаунт @${u.username} заблокирован.`,
            ),
      );
      await loadUsers();
    } catch (err) {
      setLoadError(err.message);
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    setCreateBusy(true);
    setCreateError("");
    setBanner("");
    try {
      const res = await api("/api/admin/users", {
        action: "create",
        username: createForm.username,
        password: createForm.password,
        roles: createForm.roles,
      });
      setCreateOpen(false);
      setCreateForm({ username: "", password: "", roles: [] });
      setBanner(
        pick(
          lang,
          `Đã tạo tài khoản @${res.user.username}.`,
          `Аккаунт @${res.user.username} создан.`,
        ),
      );
      await loadUsers();
    } catch (err) {
      setCreateError(err.message);
    } finally {
      setCreateBusy(false);
    }
  }

  if (!can("USER_VIEW")) {
    return (
      <section className="admin-card admin-empty-state">
        <h1>
          {pick(lang, "Không có quyền quản lý người dùng", "Нет доступа")}
        </h1>
      </section>
    );
  }

  const assignableRoles = data?.assignableRoles || [];
  const rows = data?.rows || [];
  const tabCounts = data?.tabCounts || { all: 0, staff: 0, student: 0 };
  const resetIds = new Set((data?.resetRequests || []).map((r) => r.userId));
  const activeFilterCount = [
    liveSearch.trim(),
    advForm.fullName.trim(),
    advForm.username.trim(),
    advForm.email.trim(),
    advForm.role,
    advForm.status !== "all" ? advForm.status : "",
    advForm.targetLevel,
  ].filter(Boolean).length;
  const hasActiveFilters = activeFilterCount > 0;

  return (
    <div className="admin-page-stack">
      <AdminListBar
        title={pick(lang, "Quản lý người dùng", "Пользователи")}
        badge={
          data
            ? `${data.summary?.total ?? data.total} ${pick(lang, "tài khoản", "акк.")}`
            : null
        }
        lang={lang}
      >
        <AdminSearchToggleButton
          open={showSearchCard}
          onToggle={() => setShowSearchCard((v) => !v)}
          activeCount={activeFilterCount}
          lang={lang}
        />
        {can("USER_CREATE") && (
          <button
            type="button"
            className="admin-btn-primary"
            onClick={() => {
              setCreateError("");
              setCreateOpen(true);
            }}
          >
            + {pick(lang, "Thêm mới", "Добавить")}
          </button>
        )}
      </AdminListBar>

      <AdminSearchCard
        open={showSearchCard}
        lang={lang}
        onSubmit={() => {
          setDebouncedQuery({ search: liveSearch, ...advForm });
          setPage(0);
        }}
        onReset={resetAllFilters}
        extraActions={
          <button
            type="button"
            className="admin-btn-outline"
            disabled={!data?.total || exporting || loading}
            onClick={handleExportUsers}
          >
            {exporting
              ? pick(lang, "Đang xuất…", "Экспорт…")
              : pick(
                  lang,
                  `Xuất CSV (${data?.total ?? 0})`,
                  `Экспорт (${data?.total ?? 0})`,
                )}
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
              "Tên, @tài khoản, email, vai trò…",
              "Имя, @логин, email…",
            )}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Họ tên", "ФИО")}</span>
          <input
            type="text"
            maxLength={80}
            value={advForm.fullName}
            onChange={(e) =>
              setAdvForm((p) => ({ ...p, fullName: e.target.value }))
            }
            placeholder={pick(lang, "Nhập họ tên", "Введите имя")}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Tài khoản", "Логин")}</span>
          <input
            type="text"
            maxLength={40}
            value={advForm.username}
            onChange={(e) =>
              setAdvForm((p) => ({ ...p, username: e.target.value }))
            }
            placeholder={pick(lang, "Nhập tên tài khoản", "Введите логин")}
          />
        </label>
        <label className="admin-horiz-field">
          <span>Email</span>
          <input
            type="text"
            maxLength={120}
            value={advForm.email}
            onChange={(e) =>
              setAdvForm((p) => ({ ...p, email: e.target.value }))
            }
            placeholder={pick(lang, "Nhập email", "Введите email")}
          />
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Nhóm quyền", "Роль")}</span>
          <select
            value={advForm.role}
            onChange={(e) =>
              setAdvForm((p) => ({ ...p, role: e.target.value }))
            }
          >
            <option value="">
              {pick(lang, "-- Tất cả nhóm quyền --", "-- Все роли --")}
            </option>
            {assignableRoles.map((r) => (
              <option key={r.code} value={r.code}>
                {roleName(r, lang)} ({r.code})
              </option>
            ))}
          </select>
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Trạng thái", "Статус")}</span>
          <select
            value={advForm.status}
            onChange={(e) =>
              setAdvForm((p) => ({ ...p, status: e.target.value }))
            }
          >
            <option value="all">
              {pick(lang, "-- Tất cả trạng thái --", "-- Все статусы --")}
            </option>
            <option value="active">{pick(lang, "Hoạt động", "Активен")}</option>
            <option value="disabled">
              {pick(lang, "Đã khóa quản trị", "Заблокирован")}
            </option>
            <option value="locked">
              {pick(lang, "Tạm khóa đăng nhập", "Врем. блок")}
            </option>
          </select>
        </label>
        <label className="admin-horiz-field">
          <span>{pick(lang, "Trình độ", "Уровень CEFR")}</span>
          <select
            value={advForm.targetLevel}
            onChange={(e) =>
              setAdvForm((p) => ({ ...p, targetLevel: e.target.value }))
            }
          >
            <option value="">
              {pick(lang, "-- Tất cả trình độ --", "-- Все уровни --")}
            </option>
            {LEVEL_OPTIONS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </label>
      </AdminSearchCard>

      {banner && (
        <div className="admin-alert is-success" role="status">
          {banner}
        </div>
      )}
      {loadError && (
        <div className="admin-alert is-error" role="alert">
          <span>{loadError}</span>
          <button type="button" className="admin-btn-link" onClick={loadUsers}>
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </div>
      )}

      <section className="admin-card admin-panel-card">
        <div className="admin-panel-top">
          <div
            className="admin-underline-tabs"
            role="tablist"
            aria-label={pick(lang, "Nhóm tài khoản", "Группы пользователей")}
          >
            {[
              ["all", "Tất cả", "Все", tabCounts.all],
              ["staff", "Quản trị & Giáo viên", "Сотрудники", tabCounts.staff],
              ["student", "Học viên", "Ученики", tabCounts.student],
            ].map(([id, vi, ru, count]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={`admin-underline-tab${tab === id ? " active" : ""}`}
                onClick={() => {
                  setTab(id);
                  setPage(0);
                }}
              >
                <span>{pick(lang, vi, ru)}</span>
                <span className="admin-tab-count">{count}</span>
              </button>
            ))}
          </div>

          <div className="admin-panel-top-right">
            {loading && (
              <span className="admin-live-spinner" aria-hidden="true" />
            )}
            {!showSearchCard && hasActiveFilters && (
              <button
                type="button"
                className="admin-active-filter-chip"
                onClick={resetAllFilters}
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
                  {pick(lang, "Mới thêm gần đây", "Новые сверху")}
                </option>
                <option value="USERNAME_ASC">
                  {pick(lang, "Tài khoản: A → Z", "Логин: А → Я")}
                </option>
                <option value="NAME_ASC">
                  {pick(lang, "Họ tên: A → Z", "Имя: А → Я")}
                </option>
                <option value="ACTIVE_RECENT">
                  {pick(lang, "Hoạt động gần nhất", "Недавно активные")}
                </option>
                <option value="OLDEST">
                  {pick(lang, "Tạo cũ nhất", "Старые сверху")}
                </option>
              </select>
            </label>
          </div>
        </div>

        {loading && !data ? (
          <div className="admin-table-skeleton" aria-busy="true">
            {pick(lang, "Đang tải danh sách người dùng…", "Загрузка…")}
          </div>
        ) : !rows.length ? (
          <div className="admin-empty-mini">
            <p>
              {hasActiveFilters
                ? pick(
                    lang,
                    "Không tìm thấy người dùng khớp điều kiện tìm kiếm.",
                    "Нет пользователей по заданному поиску.",
                  )
                : pick(lang, "Chưa có người dùng nào.", "Пользователей нет.")}
            </p>
          </div>
        ) : (
          <AdminTableFrame>
            <table className="admin-table admin-table-bordered admin-table-interactive">
              <thead>
                <tr>
                  <th className="admin-col-stt">STT</th>
                  <th>{pick(lang, "Tài khoản", "Логин")}</th>
                  <th>{pick(lang, "Họ tên", "ФИО")}</th>
                  <th>Email</th>
                  <th>{pick(lang, "Trình độ", "Уровень")}</th>
                  <th>{pick(lang, "Nhóm quyền", "Роли")}</th>
                  <th>{pick(lang, "Trạng thái", "Статус")}</th>
                  <th>{pick(lang, "Ngày tham gia", "Регистрация")}</th>
                  <th className="admin-col-actions">
                    {pick(lang, "Thao tác", "Действия")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u, idx) => {
                  const isMenuOpen = openActionId === u.id;
                  const isSelf = actor?.id === u.id;
                  return (
                    <tr key={u.id} onClick={() => setSelectedUser(u)}>
                      <td className="admin-col-stt">
                        {page * pageSize + idx + 1}
                      </td>
                      <td>
                        <div className="admin-user-cell">
                          <UserAvatarBadge profile={u} user={u} size="sm" />
                          <div>
                            <strong className="admin-username-accent">
                              @{u.username}
                            </strong>
                            {resetIds.has(u.id) && (
                              <small className="admin-reset-flag">
                                {pick(
                                  lang,
                                  "Yêu cầu đặt lại MK",
                                  "Запрос пароля",
                                )}
                              </small>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>{u.fullName || "—"}</td>
                      <td>{u.email || "—"}</td>
                      <td>
                        {u.targetLevel ? (
                          <span className="admin-chip">{u.targetLevel}</span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        <div className="admin-role-tags">
                          {(u.roles || []).map((r) => (
                            <span key={r.code} className="admin-chip">
                              {roleName(r, lang)}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <UserStatusBadge user={u} lang={lang} />
                      </td>
                      <td className="admin-nowrap">
                        {formatDate(u.createdAt, lang)}
                      </td>
                      <td
                        className="admin-col-actions"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="admin-row-menu-wrap">
                          <button
                            type="button"
                            className="admin-btn-outline is-sm"
                            aria-expanded={isMenuOpen}
                            onClick={() =>
                              setOpenActionId(isMenuOpen ? null : u.id)
                            }
                          >
                            {pick(lang, "Thao tác ▾", "Действия ▾")}
                          </button>
                          {isMenuOpen && (
                            <div className="admin-row-menu" role="menu">
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenActionId(null);
                                  setSelectedUser(u);
                                }}
                              >
                                {pick(
                                  lang,
                                  "Chi tiết & Phân quyền",
                                  "Подробнее и роли",
                                )}
                              </button>
                              {can("USER_ACTIVITY") && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() =>
                                    navigate(`/admin/activity?user=${u.id}`)
                                  }
                                >
                                  {pick(
                                    lang,
                                    "Nhật ký hoạt động",
                                    "Журнал действий",
                                  )}
                                </button>
                              )}
                              {can("USER_UPDATE") && !isSelf && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  className={!u.disabled ? "is-danger" : ""}
                                  onClick={() => {
                                    setOpenActionId(null);
                                    handleToggleLock(u);
                                  }}
                                >
                                  {u.disabled
                                    ? pick(
                                        lang,
                                        "Mở khóa tài khoản",
                                        "Разблокировать",
                                      )
                                    : pick(
                                        lang,
                                        "Khóa tài khoản",
                                        "Заблокировать",
                                      )}
                                </button>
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
                  `Hiển thị ${rows.length ? page * pageSize + 1 : 0}–${page * pageSize + rows.length} trong ${data.total} tài khoản`,
                  `${rows.length ? page * pageSize + 1 : 0}–${page * pageSize + rows.length} из ${data.total}`,
                )}
              </span>
              <select
                aria-label={pick(lang, "Số dòng mỗi trang", "На странице")}
                className="admin-pagesize-select"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(0);
                }}
              >
                <option value={10}>10 / {pick(lang, "trang", "стр.")}</option>
                <option value={20}>20 / {pick(lang, "trang", "стр.")}</option>
                <option value={50}>50 / {pick(lang, "trang", "стр.")}</option>
              </select>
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

      {selectedUser && (
        <AdminUserDialog
          key={`${selectedUser.id}-${selectedUser.disabled}-${(selectedUser.roles || []).map((r) => r.code).join(",")}-${selectedUser.lockedUntil || ""}`}
          user={selectedUser}
          assignableRoles={assignableRoles}
          hasResetRequest={resetIds.has(selectedUser.id)}
          onClose={() => setSelectedUser(null)}
          onChanged={loadUsers}
        />
      )}

      {createOpen && (
        <div className="admin-modal-backdrop" role="presentation">
          <form
            className="admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-user-title"
            onSubmit={handleCreateUser}
          >
            <div className="admin-dialog-top">
              <h3 id="create-user-title">
                {pick(lang, "Thêm người dùng mới", "Новый пользователь")}
              </h3>
              <button
                type="button"
                className="admin-btn-outline is-sm"
                aria-label={pick(lang, "Đóng", "Закрыть")}
                onClick={() => setCreateOpen(false)}
              >
                ✕
              </button>
            </div>
            {createError && (
              <div className="admin-alert is-error" role="alert">
                {createError}
              </div>
            )}
            <label className="admin-field">
              <span>{pick(lang, "Tên đăng nhập", "Логин")}</span>
              <input
                type="text"
                required
                minLength={3}
                maxLength={40}
                pattern="[a-zA-Z0-9_.\-]{3,40}"
                value={createForm.username}
                onChange={(e) =>
                  setCreateForm((p) => ({ ...p, username: e.target.value }))
                }
              />
            </label>
            <label className="admin-field">
              <span>
                {pick(lang, "Mật khẩu (8–128 ký tự)", "Пароль (8–128)")}
              </span>
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                value={createForm.password}
                onChange={(e) =>
                  setCreateForm((p) => ({ ...p, password: e.target.value }))
                }
              />
            </label>
            <div className="admin-field">
              <span>{pick(lang, "Vai trò", "Роль")}</span>
              <div className="admin-role-checks">
                {assignableRoles.map((role) => (
                  <label key={role.code} className="admin-check-chip">
                    <input
                      type="checkbox"
                      checked={createForm.roles.includes(role.code)}
                      onChange={() =>
                        setCreateForm((p) => {
                          const has = p.roles.includes(role.code);
                          return {
                            ...p,
                            roles: has
                              ? p.roles.filter((c) => c !== role.code)
                              : [...p.roles, role.code],
                          };
                        })
                      }
                    />
                    <span>{roleName(role, lang)}</span>
                  </label>
                ))}
              </div>
              {!createForm.roles.length && (
                <small className="admin-muted-note">
                  {pick(
                    lang,
                    "Chọn ít nhất một vai trò. Vai trò quyết định menu của tài khoản.",
                    "Выберите хотя бы одну роль: от неё зависит меню аккаунта.",
                  )}
                </small>
              )}
            </div>
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-btn-outline"
                disabled={createBusy}
                onClick={() => setCreateOpen(false)}
              >
                {pick(lang, "Hủy", "Отмена")}
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={createBusy || !createForm.roles.length}
              >
                {createBusy
                  ? pick(lang, "Đang tạo…", "Создаём…")
                  : pick(lang, "Tạo tài khoản", "Создать")}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
