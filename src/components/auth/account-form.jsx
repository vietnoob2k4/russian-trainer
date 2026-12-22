"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";

const highlights = [
  ["◎", "4 kỹ năng toàn diện", "Nghe, nói, đọc, viết với 12 dạng bài A1–C2"],
  ["▤", "Kho đề thông minh", "Lưu trữ đề trên MongoDB, ghép đề ngẫu nhiên"],
  ["✦", "Giải thích tiếng Việt", "Chấm bài tự động và nhận xét từng lỗi sai"],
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
        {visible ? "Ẩn" : "Hiện"}
      </button>
    </div>
  );
}

export function AccountForm() {
  const { status, authenticate, busy, error } = useTrainer();
  const setup = !status.accountsConfigured;
  const [fields, setFields] = useState({});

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
        <label className="field-label" htmlFor={`${prefix}-password`}>
          Mật khẩu
        </label>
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
        <div>
          <span className="auth-pill">РУССКИЙ КАЖДЫЙ ДЕНЬ</span>
          <h2>
            Học chậm cũng được,
            <br />
            <em>miễn là mỗi ngày.</em>
          </h2>
          <blockquote className="auth-quote">
            <p lang="ru">«Маленькие шаги. Большие перемены.»</p>
            <span>Bước nhỏ hôm nay, tiến bộ lớn ngày mai.</span>
          </blockquote>
        </div>

        <ul className="auth-highlights">
          {highlights.map(([icon, title, desc]) => (
            <li key={title}>
              <span className="auth-hi-icon" aria-hidden="true">
                {icon}
              </span>
              <div>
                <strong>{title}</strong>
                <small>{desc}</small>
              </div>
            </li>
          ))}
        </ul>

        <div className="auth-cyrillic-art" aria-hidden="true">
          а <b>б</b> в <i>я</i>
        </div>
      </div>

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
          Phiên làm việc được bảo mật trong 12 giờ. Cần hỗ trợ tài khoản? Liên
          hệ quản trị viên.
        </p>
      </div>
    </section>
  );
}
