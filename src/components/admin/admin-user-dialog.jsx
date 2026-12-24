"use client";

import { useEffect, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { UserAvatarBadge } from "@/components/layout/user-menu";
import { roleName } from "@/lib/shared/permissions";
import { formatDate } from "@/lib/client/constants";
import { pick } from "@/lib/shared/i18n";
import { UserStatusBadge } from "./admin-status-badge";

export function AdminUserDialog({
  user: target,
  assignableRoles,
  hasResetRequest,
  onClose,
  onChanged,
}) {
  const { user: actor, api, can, lang, navigate } = useTrainer();
  const [roles, setRoles] = useState(() =>
    (target.roles || []).map((r) => r.code),
  );
  const [disabled, setDisabled] = useState(!!target.disabled);
  const [password, setPassword] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const isSelf = actor?.id === target.id;
  const canUpdate = can("USER_UPDATE");
  const canPassword = can("USER_PASSWORD");

  function toggleRole(code) {
    setRoles((old) =>
      old.includes(code)
        ? old.length > 1
          ? old.filter((c) => c !== code)
          : old
        : [...old, code],
    );
  }

  async function runAction(body, successText) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await api("/api/admin/users", body);
      if (successText) setMessage(successText);
      onChanged?.();
      return res;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveAccess(e) {
    e.preventDefault();
    const roleChanged =
      roles.length !== (target.roles || []).length ||
      !roles.every((code) => (target.roles || []).some((r) => r.code === code));
    const lockChanged = disabled !== !!target.disabled;
    if (
      (lockChanged || roleChanged) &&
      !window.confirm(
        pick(
          lang,
          `Xác nhận cập nhật vai trò/trạng thái cho tài khoản "${target.username}"?`,
          `Подтвердить изменение ролей или статуса для «${target.username}»?`,
        ),
      )
    ) {
      return;
    }
    await runAction(
      { action: "update", id: target.id, roles, disabled },
      pick(
        lang,
        "Đã cập nhật vai trò và trạng thái tài khoản.",
        "Роли и статус обновлены.",
      ),
    );
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    const res = await runAction(
      { action: "password", id: target.id, password },
      pick(
        lang,
        "Đã đặt lại mật khẩu và thu hồi các phiên cũ.",
        "Пароль сброшен, старые сеансы завершены.",
      ),
    );
    if (res) setPassword("");
  }

  async function handleRecoveryCode() {
    const res = await runAction(
      { action: "recovery", id: target.id },
      pick(
        lang,
        "Đã tạo mã khôi phục 1 lần (chỉ hiển thị một lần).",
        "Одноразовый код восстановления создан.",
      ),
    );
    if (res?.recoveryCode) setRecoveryCode(res.recoveryCode);
  }

  return (
    <div className="admin-modal-backdrop" role="presentation">
      <div
        className="admin-modal-card is-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-user-dialog-title"
      >
        <div className="admin-dialog-top">
          <div>
            <span className="admin-eyebrow">
              {pick(lang, "CHI TIẾT TÀI KHOẢN", "ПРОФИЛЬ ПОЛЬЗОВАТЕЛЯ")}
            </span>
            <h3 id="admin-user-dialog-title">
              {pick(
                lang,
                "Thông tin chi tiết tài khoản",
                "Сведения об аккаунте",
              )}
            </h3>
          </div>
          <button
            type="button"
            className="admin-btn-outline is-sm"
            aria-label={pick(lang, "Đóng", "Закрыть")}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="admin-detail-banner">
          <div className="admin-detail-banner-left">
            <UserAvatarBadge profile={target} user={target} size="lg" />
            <div className="admin-detail-identity">
              <strong>{target.fullName || target.username}</strong>
              <div className="admin-detail-sub">
                <span>
                  {pick(lang, "Tài khoản:", "Логин:")} <b>@{target.username}</b>
                </span>
                {target.targetLevel && (
                  <>
                    <span>•</span>
                    <span>CEFR {target.targetLevel}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <UserStatusBadge user={target} lang={lang} />
        </div>

        <div className="admin-detail-grid">
          <div className="admin-detail-cell">
            <span>{pick(lang, "Tài khoản", "Логин")}</span>
            <strong className="is-accent">@{target.username}</strong>
          </div>
          <div className="admin-detail-cell">
            <span>{pick(lang, "Họ tên", "ФИО")}</span>
            <strong>{target.fullName || "—"}</strong>
          </div>
          <div className="admin-detail-cell">
            <span>Email</span>
            <strong>{target.email || "—"}</strong>
          </div>
          <div className="admin-detail-cell">
            <span>{pick(lang, "Điện thoại", "Телефон")}</span>
            <strong>{target.phone || "—"}</strong>
          </div>
          <div className="admin-detail-cell">
            <span>{pick(lang, "Ngày tạo", "Дата создания")}</span>
            <strong>{formatDate(target.createdAt, lang)}</strong>
          </div>
          <div className="admin-detail-cell">
            <span>{pick(lang, "Hoạt động gần nhất", "Последний вход")}</span>
            <strong>
              {target.lastActiveAt
                ? formatDate(target.lastActiveAt, lang)
                : pick(lang, "Chưa có", "Нет данных")}
            </strong>
            {can("USER_ACTIVITY") && (
              <button
                type="button"
                className="admin-btn-link activity-open"
                onClick={() => navigate(`/admin/activity?user=${target.id}`)}
              >
                {pick(lang, "Xem nhật ký hoạt động", "Открыть журнал")}
              </button>
            )}
          </div>
          {target.googleEmail && (
            <div className="admin-detail-cell is-full">
              <span>{pick(lang, "Đăng nhập Google", "Вход через Google")}</span>
              <strong>{target.googleEmail}</strong>
            </div>
          )}
          {target.studyGoal && (
            <div className="admin-detail-cell is-full">
              <span>{pick(lang, "Mục tiêu học tập", "Цель обучения")}</span>
              <strong>{target.studyGoal}</strong>
            </div>
          )}
          <div className="admin-detail-cell is-full">
            <span>{pick(lang, "Nhóm quyền hiện tại", "Назначенные роли")}</span>
            <div className="admin-detail-roles">
              {(target.roles || []).map((r) => (
                <span key={r.code} className="admin-chip">
                  {roleName(r, lang)} ({r.code})
                </span>
              ))}
            </div>
          </div>
        </div>

        {error && (
          <div className="admin-alert is-error" role="alert">
            {error}
          </div>
        )}
        {message && (
          <div className="admin-alert is-success" role="status">
            {message}
          </div>
        )}

        {canUpdate && (
          <form className="admin-dialog-section" onSubmit={handleSaveAccess}>
            <h4>
              {pick(lang, "Phân nhóm quyền & Trạng thái", "Роли и статус")}
            </h4>
            <div className="admin-role-checks">
              {assignableRoles.map((role) => (
                <label key={role.code} className="admin-check-chip">
                  <input
                    type="checkbox"
                    disabled={isSelf || busy}
                    checked={roles.includes(role.code)}
                    onChange={() => toggleRole(role.code)}
                  />
                  <span>{roleName(role, lang)}</span>
                </label>
              ))}
            </div>
            <label className="admin-check-chip">
              <input
                type="checkbox"
                disabled={isSelf || busy}
                checked={disabled}
                onChange={(e) => setDisabled(e.target.checked)}
              />
              <span>
                {pick(lang, "Khóa tài khoản này", "Заблокировать аккаунт")}
              </span>
            </label>
            {isSelf && (
              <p className="admin-muted-note">
                {pick(
                  lang,
                  "Không thể tự khóa hoặc tự đổi vai trò của chính mình.",
                  "Нельзя заблокировать себя или изменить свои роли.",
                )}
              </p>
            )}
            <div className="admin-inline-actions">
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={busy || isSelf}
              >
                {pick(lang, "Lưu phân quyền", "Сохранить права")}
              </button>
              {target.lockedUntil && (
                <button
                  type="button"
                  className="admin-btn-outline"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      { action: "unlock", id: target.id },
                      pick(
                        lang,
                        "Đã gỡ tạm khóa đăng nhập.",
                        "Блокировка снята.",
                      ),
                    )
                  }
                >
                  {pick(lang, "Gỡ tạm khóa", "Снять блок")}
                </button>
              )}
            </div>
          </form>
        )}

        {canPassword && (
          <div className="admin-dialog-section">
            <h4>{pick(lang, "Mật khẩu & Khôi phục", "Пароль и сброс")}</h4>
            <form className="admin-inline-form" onSubmit={handleResetPassword}>
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={pick(
                  lang,
                  "Mật khẩu mới (8–128 ký tự)",
                  "Новый пароль (8–128 символов)",
                )}
              />
              <button
                type="submit"
                className="admin-btn-outline"
                disabled={busy}
              >
                {pick(lang, "Đặt lại mật khẩu", "Сбросить пароль")}
              </button>
            </form>

            <div className="admin-inline-actions">
              <button
                type="button"
                className="admin-btn-outline"
                disabled={busy}
                onClick={handleRecoveryCode}
              >
                {pick(lang, "Cấp mã khôi phục 1 lần", "Выдать код сброса")}
              </button>
              {hasResetRequest && (
                <button
                  type="button"
                  className="admin-btn-outline"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      { action: "dismiss-reset", id: target.id },
                      pick(
                        lang,
                        "Đã đóng yêu cầu khôi phục.",
                        "Запрос закрыт.",
                      ),
                    )
                  }
                >
                  {pick(lang, "Bỏ qua yêu cầu quên MK", "Закрыть заявку")}
                </button>
              )}
            </div>

            {recoveryCode && (
              <div className="admin-recovery-box">
                <code>{recoveryCode}</code>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
