"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { useTrainer } from "@/providers/trainer-provider";
import { ThemeSwitch } from "@/components/layout/theme-switch";
import { ConnectionForm } from "./connection-form";
import { AccountForm } from "./account-form";

export function AuthScreen() {
  const { status, setupSkipped, connected, error, busy } = useTrainer();
  const isSetup = status && connected && !status.accountsConfigured;

  return (
    <div className="auth-page">
      <div className="auth-topbar">
        <div className="auth-topbar-left">
          <Link className="auth-brand" href="/" aria-label="Russo Blog">
            <BrandLogo />
          </Link>
        </div>
        <div className="auth-topbar-actions">
          <Link className="auth-back-link" href="/">
            ← Quay lại Blog
          </Link>
          <ThemeSwitch compact />
        </div>
      </div>

      <main className="auth-stage" id="main" tabIndex={-1}>
        {!status ? (
          error ? (
            <section className="auth-card auth-card-compact">
              <div className="eyebrow">KHỞI ĐỘNG HỆ THỐNG</div>
              <h1>Không kết nối được máy chủ</h1>
              <div className="error" role="alert">
                {error}
              </div>
              <button
                className="primary full spaced"
                disabled={busy}
                onClick={() => window.location.reload()}
              >
                Tải lại trang
              </button>
            </section>
          ) : (
            <section className="auth-card auth-card-compact auth-loading">
              <span className="auth-spinner" aria-hidden="true" />
              <p role="status">Đang kiểm tra kết nối hệ thống…</p>
            </section>
          )
        ) : !connected && !setupSkipped ? (
          <ConnectionForm />
        ) : status.authRequired && !status.user ? (
          connected ? (
            <AccountForm key={isSetup ? "setup" : "login"} />
          ) : (
            <ConnectionForm />
          )
        ) : (
          <section className="auth-card auth-card-compact auth-loading">
            <span className="auth-spinner" aria-hidden="true" />
            <p role="status">Đang chuyển vào không gian học tập…</p>
          </section>
        )}
      </main>

      <footer className="auth-footer">
        <div>
          <p lang="ru">С любовью к русскому языку</p>
          <small>Học tiếng Nga, từng bước một.</small>
        </div>
      </footer>
    </div>
  );
}
