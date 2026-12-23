"use client";

import { useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { usePathname } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { AuthScreen } from "@/components/auth/auth-screen";
import { CyrillicKeyboard } from "@/components/exam/cyrillic-keyboard";
import { AccountSecurityDialog } from "./account-security-dialog";
import { ThemeSwitch } from "./theme-switch";
import { LanguageSwitch } from "./language-switch";
import { pick } from "@/lib/shared/i18n";

export function AppShell({ children }) {
  const pathname = usePathname();
  const trainer = useTrainer();
  const [securityOpen, setSecurityOpen] = useState(false);
  const { status, setupSkipped, connected, busy, lang } = trainer;
  const navigation = [
    ["/portal", "⌂", pick(lang, "Trang chính", "Главная")],
    ["/practice", "▦", pick(lang, "Luyện tập", "Тренировка")],
    ["/library", "▤", pick(lang, "Kho đề đã lưu", "Банк тестов")],
    ["/history", "◷", pick(lang, "Lịch sử làm bài", "История")],
    ["/guide", "✧", pick(lang, "Cách học hiệu quả", "Методика")],
  ];
  const isPublicBlog = pathname === "/" || pathname.startsWith("/blog");
  if (isPublicBlog) {
    return children;
  }
  const showAuthScreen =
    pathname === "/login" ||
    !status ||
    (!connected && !setupSkipped) ||
    (status.authRequired && !trainer.user);
  if (showAuthScreen) {
    return <AuthScreen />;
  }
  const links = trainer.user?.isAdmin
    ? [...navigation, ["/admin", "⚙", pick(lang, "Quản trị", "Управление")]]
    : navigation;
  const title =
    links.find(([path]) => path === pathname)?.[2] ||
    (pathname.startsWith("/history/")
      ? pick(lang, "Xem lại bài", "Разбор попытки")
      : pathname === "/exam"
        ? pick(lang, "Làm bài", "Задание")
        : pick(lang, "Kết quả", "Результаты"));
  return (
    <>
      <aside className="sidebar">
        <Link
          className="brand"
          href="/portal"
          onClick={(e) => {
            e.preventDefault();
            trainer.navigate("/portal");
          }}
          aria-label={pick(
            lang,
            "Russo cổng người học",
            "Russo — учебный портал",
          )}
        >
          <BrandLogo />
        </Link>
        <div className="workspace-label">
          {pick(lang, "KHÔNG GIAN HỌC TẬP", "УЧЕБНОЕ ПРОСТРАНСТВО")}
        </div>
        <nav aria-label={pick(lang, "Điều hướng", "Навигация")}>
          {links.map(([path, icon, label]) => (
            <Link
              key={path}
              href={path}
              title={label}
              aria-label={label}
              aria-current={pathname === path ? "page" : undefined}
              className={`nav-item ${pathname === path ? "active" : ""}`}
              onClick={(e) => {
                e.preventDefault();
                trainer.navigate(path);
              }}
            >
              <span aria-hidden="true">{icon}</span>
              {label}
            </Link>
          ))}
        </nav>
        <button
          className="nav-item"
          id="database-settings"
          onClick={trainer.databaseSettings}
          disabled={busy || connected}
        >
          {connected
            ? pick(lang, "✓ MongoDB · Tự kết nối", "✓ MongoDB · Подключено")
            : pick(lang, "▤ Thử kết nối MongoDB", "▤ Подключить MongoDB")}
        </button>
        <Link
          className="nav-item"
          href="/"
          onClick={(e) => {
            e.preventDefault();
            trainer.navigate("/");
          }}
        >
          <span aria-hidden="true">✎</span>
          {pick(lang, "Blog tiếng Nga", "Блог о русском")}
        </Link>
        <div className="sidebar-card">
          <span className="small-label">
            {pick(lang, "TỪNG CHÚT MỖI NGÀY", "ШАГ ЗА ШАГОМ")}
          </span>
          <p>
            Маленькие шаги.
            <br />
            Большие перемены.
          </p>
          <span>
            {pick(
              lang,
              <>
                Bước nhỏ hôm nay,
                <br />
                tiến bộ lớn ngày mai.
              </>,
              <>
                Маленький шаг сегодня —
                <br />
                уверенность завтра.
              </>,
            )}
          </span>
          <div className="mini-art" aria-hidden="true">
            а <b>б</b> в <i>я</i>
          </div>
        </div>
        <div className="sidebar-footer">
          <span className="avatar">
            {trainer.user?.username?.[0]?.toUpperCase() || "Я"}
          </span>
          <div>
            {trainer.user?.username ||
              pick(lang, "Người học tiếng Nga", "Ученик Russo")}
            <small>
              {trainer.user
                ? trainer.user.isAdmin
                  ? pick(lang, "Quản trị viên", "Администратор")
                  : trainer.canCreate
                    ? pick(lang, "Tài khoản ra đề", "Составитель тестов")
                    : pick(lang, "Tài khoản làm bài", "Ученик")
                : pick(
                    lang,
                    "Hành trình của riêng bạn",
                    "Ваш маршрут обучения",
                  )}
            </small>
          </div>
        </div>
      </aside>
      <div className="shell">
        <header>
          <div className="breadcrumb">
            {pick(lang, "Không gian học tập", "Учебный портал")} <span>/</span>
            <strong>{title}</strong>
          </div>
          <div className="header-tools">
            <LanguageSwitch compact />
            <ThemeSwitch />
            {trainer.user ? (
              <div className="account-actions">
                <span className="account-label" title={trainer.user.username}>
                  {trainer.user.username} ·{" "}
                  {trainer.canCreate
                    ? pick(lang, "Ra đề", "Автор")
                    : pick(lang, "Làm bài", "Ученик")}
                </span>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => setSecurityOpen(true)}
                >
                  {pick(lang, "Bảo mật", "Пароль")}
                </button>
                <button
                  className="secondary"
                  disabled={busy || trainer.recordingActive}
                  onClick={trainer.logout}
                >
                  {pick(lang, "Đăng xuất", "Выйти")}
                </button>
              </div>
            ) : (
              <span className="header-note">
                Привет! <span aria-hidden="true">☀</span>{" "}
                {pick(
                  lang,
                  "Hôm nay học một chút nhé.",
                  "Позанимаемся немного сегодня.",
                )}
              </span>
            )}
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <footer>
          С любовью к русскому языку <span>·</span>{" "}
          {pick(
            lang,
            "Học chậm cũng được, miễn là mỗi ngày.",
            "Можно не спешить, главное — заниматься каждый день.",
          )}
        </footer>
      </div>
      {trainer.user && <CyrillicKeyboard />}
      {trainer.user && securityOpen && (
        <AccountSecurityDialog onClose={() => setSecurityOpen(false)} />
      )}
    </>
  );
}
