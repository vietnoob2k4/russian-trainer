"use client";

import { useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";

export function AccountSecurityDialog({ onClose }) {
  const { user, api, run, busy, error, setError, lang } = useTrainer();
  const ref = useRef(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setError("");
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, [setError]);

  async function handleChangePassword(e) {
    e.preventDefault();
    setMessage("");
    if (newPassword !== confirm) {
      const input = e.currentTarget.elements.namedItem("sec-confirm");
      input?.setCustomValidity(
        pick(
          lang,
          "Mật khẩu nhập lại chưa khớp.",
          "Повторный пароль не совпадает.",
        ),
      );
      input?.reportValidity();
      input?.setCustomValidity("");
      return;
    }
    await run(async () => {
      await api("/api/auth/security", {
        action: "change-password",
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
      setMessage(
        pick(
          lang,
          "Đã đổi mật khẩu thành công. Các phiên đăng nhập khác đã bị thu hồi.",
          "Пароль успешно изменён. Остальные сеансы завершены.",
        ),
      );
    });
  }

  async function handleGenerateRecovery() {
    setMessage("");
    await run(async () => {
      const data = await api("/api/auth/security", {
        action: "generate-recovery",
      });
      setRecoveryCode(data.recoveryCode);
      setMessage(
        pick(
          lang,
          "Hãy sao chép và cất giữ mã khôi phục bên dưới. Mã chỉ hiển thị một lần và dùng được 1 lần khi quên mật khẩu.",
          "Скопируйте и сохраните код восстановления ниже. Он показывается один раз и сработает однократно при сбросе пароля.",
        ),
      );
    });
  }

  return (
    <dialog
      className="admin-dialog security-dialog"
      ref={ref}
      aria-labelledby="security-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={onClose}
    >
      <div className="admin-dialog-heading">
        <div>
          <div className="eyebrow">
            {pick(lang, "BẢO MẬT TÀI KHOẢN", "БЕЗОПАСНОСТЬ АККАУНТА")}
          </div>
          <h2 id="security-dialog-title">{user?.username}</h2>
        </div>
        <button
          type="button"
          className="secondary"
          aria-label={pick(lang, "Đóng", "Закрыть")}
          onClick={onClose}
        >
          ×
        </button>
      </div>

      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="status-note auth-success-box" role="status">
          {message}
        </div>
      )}

      <section className="security-block">
        <h3>
          {pick(
            lang,
            "Mã khôi phục 1 lần (khi quên mật khẩu)",
            "Одноразовый код восстановления",
          )}
        </h3>
        <p className="tiny">
          {pick(
            lang,
            "Tạo mã khôi phục cá nhân để tự đặt lại mật khẩu tại màn hình đăng nhập mà không cần chờ quản trị viên.",
            "Создайте личный код восстановления, чтобы сбросить пароль на экране входа без участия администратора.",
          )}
        </p>
        {recoveryCode && (
          <div className="recovery-code-box">
            <code>{recoveryCode}</code>
          </div>
        )}
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={handleGenerateRecovery}
        >
          {recoveryCode
            ? pick(lang, "Tạo mã khôi phục mới", "Создать новый код")
            : pick(lang, "Tạo mã khôi phục", "Создать код восстановления")}
        </button>
      </section>

      <section className="security-block">
        <h3>{pick(lang, "Đổi mật khẩu", "Сменить пароль")}</h3>
        <form className="security-form" onSubmit={handleChangePassword}>
          <label>
            {pick(lang, "Mật khẩu hiện tại", "Текущий пароль")}
            <input
              type="password"
              required
              maxLength={128}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </label>
          <label>
            {pick(
              lang,
              "Mật khẩu mới (8–128 ký tự)",
              "Новый пароль (8–128 символов)",
            )}
            <input
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </label>
          <label>
            {pick(lang, "Nhập lại mật khẩu mới", "Повторите новый пароль")}
            <input
              name="sec-confirm"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => {
                e.target.setCustomValidity("");
                setConfirm(e.target.value);
              }}
            />
          </label>
          <button className="primary" disabled={busy}>
            {busy
              ? pick(lang, "Đang lưu…", "Сохраняем…")
              : pick(lang, "Cập nhật mật khẩu", "Обновить пароль")}
          </button>
        </form>
      </section>
    </dialog>
  );
}
