"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";

const skillPills = [
  [
    "Đọc hiểu",
    <svg
      key="read"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
    >
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" />
      <path d="M8 7h8M8 11h8" />
    </svg>,
  ],
  [
    "Nghe hiểu",
    <svg
      key="listen"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
    >
      <path d="M4 13a8 8 0 0 1 16 0v5a2 2 0 0 1-2 2h-2v-6h4M4 18a2 2 0 0 0 2 2h2v-6H4z" />
    </svg>,
  ],
  [
    "Luyện nói",
    <svg
      key="speak"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
    >
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8" />
    </svg>,
  ],
  [
    "Viết câu",
    <svg
      key="write"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
    >
      <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
    </svg>,
  ],
];

const recoveryModes = [
  ["request", "Gửi yêu cầu"],
  ["reset-with-code", "Mã khôi phục"],
  ["reset-with-master", "Khóa hệ thống"],
];

function PasswordInput({
  id,
  name,
  autoComplete,
  minLength,
  maxLength,
  value,
  onChange,
  onBlur,
  placeholder,
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="auth-password-wrap">
      <input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        required
        minLength={minLength}
        maxLength={maxLength}
        value={value}
        placeholder={placeholder}
        onChange={onChange}
        onBlur={onBlur}
      />
      <button
        type="button"
        className="auth-eye-btn"
        aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
        aria-pressed={visible}
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? (
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 4.2A10.9 10.9 0 0 1 12 4c5.5 0 9.6 3.5 11 8-0.6 1.9-1.7 3.6-3.2 5M6.6 6.6C4.6 8 3.2 9.9 2 12c1.4 4.5 5.5 8 11 8 1.5 0 2.9-.3 4.2-.8" />
          </svg>
        ) : (
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M2 12c1.4-4.5 5.5-8 10-8s8.6 3.5 10 8c-1.4 4.5-5.5 8-10 8s-8.6-3.5-10-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}

function ForgotPasswordForm({ onBack }) {
  const { api, run, busy, error, setError } = useTrainer();
  const [mode, setMode] = useState("request");
  const [username, setUsername] = useState("");
  const [note, setNote] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [masterKey, setMasterKey] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [doneMessage, setDoneMessage] = useState("");

  function switchMode(next) {
    setMode(next);
    setDoneMessage("");
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setDoneMessage("");
    if (mode !== "request" && password !== confirm) {
      const input = e.currentTarget.elements.namedItem("forgot-confirm");
      input?.setCustomValidity("Mật khẩu nhập lại chưa khớp.");
      input?.reportValidity();
      input?.setCustomValidity("");
      return;
    }
    await run(async () => {
      if (mode === "request") {
        await api("/api/auth/forgot-password", {
          action: "request",
          username,
          note,
        });
        setDoneMessage(
          "Nếu tài khoản tồn tại và đang hoạt động, yêu cầu đặt lại mật khẩu đã được gửi tới quản trị viên.",
        );
        setNote("");
        return;
      }
      await api("/api/auth/forgot-password", {
        action: mode,
        username,
        ...(mode === "reset-with-code" ? { recoveryCode } : { masterKey }),
        password,
      });
      setDoneMessage(
        "Đã đặt lại mật khẩu thành công. Bạn có thể quay lại đăng nhập bằng mật khẩu mới.",
      );
      setRecoveryCode("");
      setMasterKey("");
      setPassword("");
      setConfirm("");
    });
  }

  return (
    <div className="auth-form-pane">
      <div className="auth-form-head">
        <button
          type="button"
          className="auth-inline-back"
          onClick={() => {
            setError("");
            onBack();
          }}
        >
          ← Quay lại đăng nhập
        </button>
        <div className="eyebrow">KHÔI PHỤC TÀI KHOẢN</div>
        <h1 id="login-heading">Quên mật khẩu</h1>
        <p>
          Chọn cách gửi yêu cầu tới quản trị viên, dùng mã khôi phục 1 lần hoặc
          khóa hệ thống.
        </p>
      </div>

      <div
        className="auth-recovery-tabs"
        role="tablist"
        aria-label="Cách khôi phục"
      >
        {recoveryModes.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mode === key}
            className={mode === key ? "primary" : "secondary"}
            onClick={() => switchMode(key)}
          >
            {label}
          </button>
        ))}
      </div>

      <form className="auth-login-form" onSubmit={handleSubmit}>
        <fieldset className="account-fields" disabled={busy}>
          <label className="field-label" htmlFor="forgot-username">
            Tên đăng nhập
          </label>
          <input
            id="forgot-username"
            name="forgot-username"
            autoComplete="username"
            placeholder="Nhập tên đăng nhập cần khôi phục"
            required
            minLength={3}
            maxLength={40}
            pattern="[A-Za-z0-9_.\-]{3,40}"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />

          {mode === "request" && (
            <>
              <label className="field-label" htmlFor="forgot-note">
                Ghi chú cho quản trị viên (không bắt buộc)
              </label>
              <input
                id="forgot-note"
                name="forgot-note"
                maxLength={160}
                placeholder="vd: Mình quên mật khẩu tài khoản học"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </>
          )}

          {mode === "reset-with-code" && (
            <>
              <label className="field-label" htmlFor="forgot-code">
                Mã khôi phục
              </label>
              <input
                id="forgot-code"
                name="forgot-code"
                autoComplete="off"
                placeholder="vd: RUSSO-XXXX-XXXX-XXXX"
                required
                maxLength={64}
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value)}
              />
            </>
          )}

          {mode === "reset-with-master" && (
            <>
              <label className="field-label" htmlFor="forgot-master">
                Mật khẩu kết nối MongoDB / Khóa khôi phục
              </label>
              <PasswordInput
                id="forgot-master"
                name="forgot-master"
                autoComplete="off"
                placeholder="Nhập mật khẩu DB trong appsettings.local.json"
                minLength={1}
                maxLength={1024}
                value={masterKey}
                onChange={(e) => setMasterKey(e.target.value)}
              />
            </>
          )}

          {mode !== "request" && (
            <>
              <label className="field-label" htmlFor="forgot-password">
                Mật khẩu mới
              </label>
              <PasswordInput
                id="forgot-password"
                name="forgot-password"
                autoComplete="new-password"
                placeholder="Ít nhất 8 ký tự"
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <label className="field-label" htmlFor="forgot-confirm">
                Nhập lại mật khẩu mới
              </label>
              <PasswordInput
                id="forgot-confirm"
                name="forgot-confirm"
                autoComplete="new-password"
                placeholder="Nhập lại mật khẩu mới"
                minLength={8}
                maxLength={128}
                value={confirm}
                onChange={(e) => {
                  e.target.setCustomValidity("");
                  setConfirm(e.target.value);
                }}
                onBlur={(e) =>
                  e.target.setCustomValidity(
                    e.target.value === password
                      ? ""
                      : "Mật khẩu nhập lại chưa khớp.",
                  )
                }
              />
            </>
          )}
        </fieldset>

        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        {doneMessage && (
          <div className="status-note auth-success-box" role="status">
            {doneMessage}
          </div>
        )}

        <button className="primary full auth-submit-btn" disabled={busy}>
          {busy
            ? "Đang xử lý…"
            : mode === "request"
              ? "Gửi yêu cầu đặt lại mật khẩu"
              : "Đặt lại mật khẩu mới"}
        </button>
      </form>
    </div>
  );
}

export function AccountForm() {
  const { status, authenticate, busy, error, setError } = useTrainer();
  const setup = !status.accountsConfigured;
  const [fields, setFields] = useState({});
  const [forgot, setForgot] = useState(false);

  function credentials(prefix, label, hint) {
    return (
      <fieldset className="account-fields" disabled={busy}>
        {label && <legend>{label}</legend>}
        {hint && <p className="auth-fieldset-hint">{hint}</p>}
        <label className="field-label" htmlFor={`${prefix}-username`}>
          Tên đăng nhập
        </label>
        <input
          id={`${prefix}-username`}
          name={`${prefix}-username`}
          autoComplete={setup ? "off" : "username"}
          placeholder={setup ? "vd: teacher_ru" : "Nhập tên đăng nhập"}
          required
          minLength={3}
          maxLength={40}
          pattern="[A-Za-z0-9_.\-]{3,40}"
          value={fields[`${prefix}Username`] || ""}
          onChange={(e) =>
            setFields({ ...fields, [`${prefix}Username`]: e.target.value })
          }
        />
        <div className="auth-label-row">
          <label className="field-label" htmlFor={`${prefix}-password`}>
            Mật khẩu
          </label>
          {!setup && (
            <button
              type="button"
              className="auth-forgot-link"
              onClick={() => {
                setError("");
                setForgot(true);
              }}
            >
              Quên mật khẩu?
            </button>
          )}
        </div>
        <PasswordInput
          id={`${prefix}-password`}
          name={`${prefix}-password`}
          autoComplete={setup ? "new-password" : "current-password"}
          placeholder={setup ? "Ít nhất 8 ký tự" : "Nhập mật khẩu"}
          minLength={setup ? 8 : 1}
          maxLength={128}
          value={fields[`${prefix}Password`] || ""}
          onChange={(e) =>
            setFields({ ...fields, [`${prefix}Password`]: e.target.value })
          }
        />
        {setup && (
          <>
            <label className="field-label" htmlFor={`${prefix}-confirm`}>
              Nhập lại mật khẩu
            </label>
            <PasswordInput
              id={`${prefix}-confirm`}
              name={`${prefix}-confirm`}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu"
              minLength={8}
              maxLength={128}
              value={fields[`${prefix}Confirm`] || ""}
              onChange={(e) => {
                e.target.setCustomValidity("");
                setFields({ ...fields, [`${prefix}Confirm`]: e.target.value });
              }}
              onBlur={(e) =>
                e.target.setCustomValidity(
                  e.target.value === fields[`${prefix}Password`]
                    ? ""
                    : "Mật khẩu nhập lại chưa khớp.",
                )
              }
            />
          </>
        )}
      </fieldset>
    );
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (setup) {
      for (const prefix of ["teacher", "student"]) {
        if (fields[`${prefix}Password`] !== fields[`${prefix}Confirm`]) {
          const input = e.currentTarget.elements.namedItem(
            `${prefix}-password`,
          );
          input.setCustomValidity("Mật khẩu nhập lại chưa khớp.");
          input.reportValidity();
          input.setCustomValidity("");
          return;
        }
      }
    }
    authenticate(
      setup
        ? Object.fromEntries(
            ["teacher", "student"].map((role) => [
              role,
              {
                username: fields[`${role}Username`],
                password: fields[`${role}Password`],
              },
            ]),
          )
        : {
            username: fields.loginUsername,
            password: fields.loginPassword,
          },
      setup,
    );
  }

  if (setup) {
    return (
      <section className="auth-card auth-setup-card">
        <div className="auth-setup-head">
          <div className="eyebrow">KHỞI TẠO KHÔNG GIAN RUSSO</div>
          <h1>Thiết lập hai tài khoản ban đầu</h1>
          <p>
            Tạo tài khoản ra đề (quản lý kho chung) và tài khoản làm bài (luyện
            tập, lưu lịch sử riêng). Chỉ cần thiết lập một lần.
          </p>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="account-grid">
            {credentials(
              "teacher",
              "✎ Tài khoản ra đề",
              "Tạo đề AI, thêm bộ đề mẫu và quản trị hệ thống.",
            )}
            {credentials(
              "student",
              "▤ Tài khoản làm bài",
              "Làm đề đã lưu, thi thử và theo dõi tiến độ riêng.",
            )}
          </div>
          <p className="tiny auth-setup-note">
            Tên đăng nhập gồm 3–40 ký tự a–z, số, _, . hoặc -. Mật khẩu tối
            thiểu 8 ký tự.
          </p>
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          <button className="primary full spaced" disabled={busy}>
            {busy
              ? "Đang khởi tạo tài khoản…"
              : "Lưu hai tài khoản & đăng nhập người ra đề"}
          </button>
        </form>
      </section>
    );
  }

  return (
    <section className="auth-modal" aria-labelledby="login-heading">
      <div className="auth-showcase">
        <div className="auth-showcase-copy">
          <h2 className="auth-default">
            Học chậm cũng được,
            <br />
            <em>miễn là mỗi ngày.</em>
          </h2>
          <h2 className="auth-social">
            Học tập hôm nay,
            <br />
            <em>vững bước ngày mai.</em>
          </h2>
          <p>Một chút tiếng Nga mỗi ngày cùng với những bài tập nhẹ nhàng.</p>
        </div>

        <div className="auth-art">
          <img
            className="auth-illustration auth-default"
            src="/images/login-study-cutout.webp"
            alt="Minh họa học tiếng Nga Russo"
            width={1536}
            height={1024}
          />
          <img
            className="auth-illustration auth-social"
            src="/images/login-poster-cutout.png"
            alt="Tranh cổ động hai người học tiếng Nga với sách và biểu tượng Moscow"
            width={1536}
            height={1024}
          />
        </div>

        <ul className="auth-skills" aria-label="4 kỹ năng luyện tập">
          {skillPills.map(([label, icon]) => (
            <li key={label}>
              {icon}
              <span>{label}</span>
            </li>
          ))}
        </ul>
      </div>

      {forgot ? (
        <ForgotPasswordForm onBack={() => setForgot(false)} />
      ) : (
        <div className="auth-form-pane">
          <div className="auth-form-head">
            <div className="eyebrow">CỔNG ĐĂNG NHẬP</div>
            <h1 id="login-heading">Chào mừng trở lại</h1>
            <p>
              Đăng nhập để tiếp tục luyện tiếng Nga hoặc quản lý kho đề của bạn.
            </p>
          </div>

          <form className="auth-login-form" onSubmit={handleSubmit}>
            {credentials("login")}
            {error && (
              <div className="error" role="alert">
                {error}
              </div>
            )}
            <button className="primary full auth-submit-btn" disabled={busy}>
              {busy ? "Đang đăng nhập…" : "Đăng nhập vào không gian học"}
            </button>
          </form>

          <p className="tiny auth-form-note">
            Phiên làm việc được bảo mật trong 12 giờ. Cần hỗ trợ tài khoản? Dùng
            mục <strong>Quên mật khẩu?</strong> ở trên.
          </p>
        </div>
      )}
    </section>
  );
}
