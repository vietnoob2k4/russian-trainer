"use client";

import "@/styles/login-masha.css";
import "@/styles/login-scene.css";
import "@/styles/login-ornament.css";
import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { useTrainer } from "@/providers/trainer-provider";
import { ThemeSwitch } from "@/components/layout/theme-switch";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { TopbarScene } from "@/components/layout/topbar-scene";
import { useRussoTheme } from "@/lib/client/theme";
import { pick } from "@/lib/shared/i18n";
import { ConnectionForm } from "./connection-form";
import { AccountForm } from "./account-form";

export function AuthScreen() {
  const { status, setupSkipped, connected, error, busy, lang } = useTrainer();
  const theme = useRussoTheme();
  const isSetup = status && connected && !status.accountsConfigured;

  return (
    <div className="auth-page">
      <TopbarScene theme={theme} />
      <div className="auth-topbar">
        <div className="auth-topbar-left">
          <Link className="auth-brand" href="/" aria-label="Russo Blog">
            <BrandLogo />
          </Link>
        </div>
        <div className="auth-topbar-actions">
          <Link className="auth-back-link" href="/">
            {pick(lang, "← Quay lại Blog", "← Назад в блог")}
          </Link>
          <LanguageSwitch compact />
          <ThemeSwitch compact />
        </div>
      </div>

      <main className="auth-stage" id="main" tabIndex={-1}>
        {!status ? (
          error ? (
            <section className="auth-card auth-card-compact">
              <div className="eyebrow">
                {pick(lang, "KHỞI ĐỘNG HỆ THỐNG", "ЗАПУСК СИСТЕМЫ")}
              </div>
              <h1>
                {pick(
                  lang,
                  "Không kết nối được máy chủ",
                  "Нет связи с сервером",
                )}
              </h1>
              <div className="error" role="alert">
                {error}
              </div>
              <button
                className="primary full spaced"
                disabled={busy}
                onClick={() => window.location.reload()}
              >
                {pick(lang, "Tải lại trang", "Обновить страницу")}
              </button>
            </section>
          ) : (
            <section className="auth-card auth-card-compact auth-loading">
              <span className="auth-spinner" aria-hidden="true" />
              <p role="status">
                {pick(
                  lang,
                  "Đang kiểm tra kết nối hệ thống…",
                  "Проверяем подключение к системе…",
                )}
              </p>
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
            <p role="status">
              {pick(
                lang,
                "Đang chuyển vào không gian học tập…",
                "Переходим в учебное пространство…",
              )}
            </p>
          </section>
        )}
      </main>

      <footer className="auth-footer">
        <div>
          <p lang="ru">С любовью к русскому языку</p>
          <small>
            {pick(
              lang,
              "Học tiếng Nga, từng bước một.",
              "Изучаем русский язык шаг за шагом.",
            )}
          </small>
        </div>
      </footer>
    </div>
  );
}
