"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { usePathname } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { adminSections, roleName } from "@/lib/shared/permissions";
import { useChat } from "@/providers/chat-provider";
import { AuthScreen } from "@/components/auth/auth-screen";
import { CyrillicKeyboard } from "@/components/exam/cyrillic-keyboard";
import { AccountSecurityDialog } from "./account-security-dialog";
import { ThemeSwitch } from "./theme-switch";
import { LanguageSwitch } from "./language-switch";
import { UserMenu, UserAvatarBadge } from "./user-menu";
import { AdminShell } from "@/components/admin/admin-shell";
import { pick } from "@/lib/shared/i18n";

export function AppShell({ children }) {
  const pathname = usePathname();
  const trainer = useTrainer();
  const chat = useChat();
  const {
    status,
    setupSkipped,
    connected,
    busy,
    lang,
    profile,
    securityOpen,
    setSecurityOpen,
  } = trainer;
  const learning = [
    // path, icon, label, short label for the phone navigation bar
    [
      "/portal",
      "⌂",
      pick(lang, "Trang chính", "Главная"),
      pick(lang, "Chính", "Главная"),
    ],
    [
      "/practice",
      "▦",
      pick(lang, "Luyện tập", "Тренировка"),
      pick(lang, "Luyện", "Тесты"),
    ],
    [
      "/library",
      "▤",
      pick(lang, "Kho đề đã lưu", "Банк тестов"),
      pick(lang, "Kho đề", "Банк"),
    ],
    [
      "/history",
      "◷",
      pick(lang, "Lịch sử làm bài", "История"),
      pick(lang, "Lịch sử", "История"),
    ],
    [
      "/guide",
      "✧",
      pick(lang, "Cách học hiệu quả", "Методика"),
      pick(lang, "Cách học", "Советы"),
    ],
  ];
  const navigation = chat.enabled
    ? [
        ...learning,
        [
          "/messages",
          "✉",
          pick(lang, "Tin nhắn", "Сообщения"),
          pick(lang, "Nhắn tin", "Чат"),
        ],
      ]
    : learning;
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
  if (trainer.user?.isAdmin) {
    return <AdminShell>{children}</AdminShell>;
  }
  const links = adminSections(trainer.user).length
    ? [
        ...navigation,
        [
          "/admin",
          "⚙",
          pick(lang, "Quản trị", "Управление"),
          pick(lang, "Quản trị", "Админ"),
        ],
      ]
    : navigation;
  const roleNames = (trainer.user?.roles || [])
    .map((role) => roleName(role, lang))
    .join(", ");
  const title =
    links.find(([path]) => path === pathname)?.[2] ||
    (pathname === "/profile"
      ? pick(lang, "Thông tin cá nhân", "Личный профиль")
      : pathname.startsWith("/history/")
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
          {links.map(([path, icon, label, shortLabel]) => (
            <Link
              key={path}
              href={path}
              title={label}
              aria-label={
                path === "/messages" && chat.unread
                  ? pick(
                      lang,
                      `${label}, ${chat.unread} tin chưa đọc`,
                      `${label}, непрочитанных: ${chat.unread}`,
                    )
                  : label
              }
              aria-current={pathname === path ? "page" : undefined}
              className={`nav-item ${pathname === path ? "active" : ""}`}
              onClick={(e) => {
                e.preventDefault();
                trainer.navigate(path);
              }}
            >
              <span aria-hidden="true">{icon}</span>
              <span className="nav-label">
                <span className="label-full">{label}</span>
                <span className="label-short">{shortLabel}</span>
              </span>
              {path === "/messages" && chat.unread > 0 && (
                <b className="nav-badge" aria-hidden="true">
                  {chat.unread > 99 ? "99+" : chat.unread}
                </b>
              )}
            </Link>
          ))}
        </nav>
        <button
          className="nav-item"
          id="database-settings"
          onClick={trainer.databaseSettings}
          disabled={busy || connected}
        >
          <span aria-hidden="true">{connected ? "✓" : "↻"}</span>
          <span className="nav-label">
            {connected
              ? pick(lang, "MongoDB · Tự kết nối", "MongoDB · Подключено")
              : pick(lang, "Thử kết nối MongoDB", "Подключить MongoDB")}
          </span>
        </button>
        <Link
          className="nav-item"
          href="/"
          title={pick(lang, "Blog tiếng Nga", "Блог о русском")}
          aria-label={pick(lang, "Blog tiếng Nga", "Блог о русском")}
          onClick={(e) => {
            e.preventDefault();
            trainer.navigate("/");
          }}
        >
          <span aria-hidden="true">✎</span>
          <span className="nav-label">
            <span className="label-full">
              {pick(lang, "Blog tiếng Nga", "Блог о русском")}
            </span>
            <span className="label-short">{pick(lang, "Blog", "Блог")}</span>
          </span>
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
          <Link
            href="/profile"
            className="sidebar-footer-profile"
            title={pick(lang, "Thông tin cá nhân", "Личный профиль")}
          >
            <UserAvatarBadge
              profile={profile}
              user={trainer.user}
              size="sm"
              className="avatar"
            />
            <div className="sidebar-footer-meta">
              {profile?.fullName?.trim() ||
                trainer.user?.username ||
                pick(lang, "Người học tiếng Nga", "Ученик Russo")}
              <small>
                {trainer.user
                  ? roleNames
                  : pick(
                      lang,
                      "Hành trình của riêng bạn",
                      "Ваш маршрут обучения",
                    )}
              </small>
            </div>
          </Link>
          {trainer.user && (
            <button
              type="button"
              className="sidebar-footer-logout"
              disabled={busy}
              onClick={trainer.logout}
              title={pick(lang, "Đăng xuất", "Выйти")}
              aria-label={pick(lang, "Đăng xuất", "Выйти")}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          )}
        </div>
      </aside>
      <div className="shell">
        <header>
          <div className="breadcrumb">
            <span className="breadcrumb-root">
              {pick(lang, "Không gian học tập", "Учебный портал")}
              <span>/</span>
            </span>
            <strong>{title}</strong>
          </div>
          <div className="header-tools">
            <LanguageSwitch compact />
            <ThemeSwitch />
            {trainer.user ? (
              <UserMenu />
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
