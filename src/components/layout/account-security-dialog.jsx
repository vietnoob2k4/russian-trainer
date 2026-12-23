"use client";

import { useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";

export function AccountSecurityDialog({ onClose }) {
  const { user, api, run, busy, error, setError } = useTrainer();
  const ref = useRef(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setError("");
    ref.current?.showModal();
  }, [setError]);

  async function handleChangePassword(e) {
    e.preventDefault();
    setMessage("");
    if (newPassword !== confirm) {
      const input = e.currentTarget.elements.namedItem("sec-confirm");
      input?.setCustomValidity("Mật khẩu nhập lại chưa khớp.");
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
        "Đã đổi mật khẩu thành công. Các phiên đăng nhập khác đã bị thu hồi.",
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
        "Hãy sao chép và cất giữ mã khôi phục bên dưới. Mã chỉ hiển thị một lần và dùng được 1 lần khi quên mật khẩu.",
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
          <div className="eyebrow">BẢO MẬT TÀI KHOẢN</div>
          <h2 id="security-dialog-title">{user?.username}</h2>
        </div>
        <button
          type="button"
          className="secondary"
          aria-label="Đóng"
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
        <h3>Mã khôi phục 1 lần (khi quên mật khẩu)</h3>
        <p className="tiny">
          Tạo mã khôi phục cá nhân để tự đặt lại mật khẩu tại màn hình đăng nhập
          mà không cần chờ quản trị viên.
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
          {recoveryCode ? "Tạo mã khôi phục mới" : "Tạo mã khôi phục"}
        </button>
      </section>

      <section className="security-block">
        <h3>Đổi mật khẩu</h3>
        <form className="security-form" onSubmit={handleChangePassword}>
          <label>
            Mật khẩu hiện tại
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
            Mật khẩu mới (8–128 ký tự)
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
            Nhập lại mật khẩu mới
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
            {busy ? "Đang lưu…" : "Cập nhật mật khẩu"}
          </button>
        </form>
      </section>
    </dialog>
  );
}
