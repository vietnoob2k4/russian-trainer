"use client";

import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { ThemeSwitch } from "@/components/layout/theme-switch";
import { ConnectionForm } from "./connection-form";
import { AccountForm } from "./account-form";

export function AuthScreen() {
  const { status, setupSkipped, connected, error, connect, busy } =
    useTrainer();
  const isSetup = status && connected && !status.accountsConfigured;

  return (
    <div className="auth-page">
      <div className="auth-bg" aria-hidden="true" />
      <div className="auth-overlay" aria-hidden="true" />

      <div className="auth-topbar">
        <div className="auth-topbar-left">
          <Link className="auth-brand" href="/" aria-label="Russo Blog">
            <span className="brand-mark" aria-hidden="true">
              <span className="brand-default">я</span>
              <span className="brand-red-gold">☭</span>
            </span>
            <span className="auth-brand-name">
              russo<span className="brand-dot">.</span>
            </span>
          </Link>
          <Link className="auth-back-link" href="/">
            ← Quay lại Blog
          </Link>
        </div>
        <ThemeSwitch />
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
        С любовью к русскому языку · Không gian luyện tiếng Nga A1–C2
      </footer>
    </div>
  );
}
