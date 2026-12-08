"use client";

import { useState } from "react";
import { useTrainer } from "./trainer-provider";

export function AccountForm() {
  const { status, authenticate, busy, error } = useTrainer();
  const setup = !status.accountsConfigured;
  const [fields, setFields] = useState({});
  function credentials(prefix, label) {
    return (
      <fieldset className="account-fields" disabled={busy}>
        <legend>{label}</legend>
        <label className="field-label" htmlFor={`${prefix}-username`}>
          Tên đăng nhập
        </label>
        <input
          id={`${prefix}-username`}
          name={`${prefix}-username`}
          autoComplete={setup ? "off" : "username"}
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
        <input
          id={`${prefix}-password`}
          name={`${prefix}-password`}
          type="password"
          autoComplete={setup ? "new-password" : "current-password"}
          required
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
            <input
              id={`${prefix}-confirm`}
              type="password"
              autoComplete="new-password"
              required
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
  return (
    <section className="panel account-panel">
      <div className="eyebrow">TÀI KHOẢN RUSSO</div>
      <h1>{setup ? "Thiết lập tài khoản" : "Chào mừng trở lại"}</h1>
      <p>
        {setup
          ? "Tạo hai tài khoản: người ra đề quản lý kho chung, người làm bài luyện tập và lưu lịch sử riêng. Chỉ cần thiết lập một lần."
          : "Đăng nhập để ra đề hoặc tiếp tục luyện tiếng Nga."}
      </p>
      <form
        onSubmit={(e) => {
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
        }}
      >
        {setup ? (
          <div className="account-grid">
            {credentials("teacher", "✎ Tài khoản ra đề")}
            {credentials("student", "▤ Tài khoản làm bài")}
          </div>
        ) : (
          credentials("login", "Đăng nhập")
        )}
        {setup && (
          <p className="tiny">
            Tên đăng nhập: 3–40 ký tự a–z, số, _, . hoặc -. Mật khẩu: ít nhất 8
            ký tự. Đây là tài khoản của app.
          </p>
        )}
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <button className="primary full spaced" disabled={busy}>
          {busy
            ? "Đang xử lý…"
            : setup
              ? "Lưu hai tài khoản & đăng nhập người ra đề"
              : "Đăng nhập"}
        </button>
      </form>
    </section>
  );
}
