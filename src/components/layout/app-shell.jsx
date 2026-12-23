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

const navigation = [
  ["/portal", "▦", "Luyện tập"],
  ["/library", "▤", "Kho đề đã lưu"],
  ["/history", "◷", "Lịch sử làm bài"],
  ["/guide", "✧", "Cách học hiệu quả"],
];
export function AppShell({ children }) {
  const pathname = usePathname();
  const trainer = useTrainer();
  const [securityOpen, setSecurityOpen] = useState(false);
  const { status, setupSkipped, connected, busy } = trainer;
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
    ? [...navigation, ["/admin", "⚙", "Quản trị"]]
    : navigation;
  const title =
    links.find(([path]) => path === pathname)?.[2] ||
    (pathname.startsWith("/history/")
      ? "Xem lại bài"
      : pathname === "/exam"
        ? "Làm bài"
        : "Kết quả");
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
          aria-label="Russo cổng người học"
        >
          <BrandLogo />
        </Link>
        <div className="workspace-label">KHÔNG GIAN HỌC TẬP</div>
        <nav aria-label="Điều hướng">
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
          {connected ? "✓ MongoDB · Tự kết nối" : "▤ Thử kết nối MongoDB"}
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
          Blog tiếng Nga
        </Link>
        <div className="sidebar-card">
          <span className="small-label">TỪNG CHÚT MỖI NGÀY</span>
          <p>
            Маленькие шаги.
            <br />
            Большие перемены.
          </p>
          <span>
            Bước nhỏ hôm nay,
            <br />
            tiến bộ lớn ngày mai.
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
            {trainer.user?.username || "Người học tiếng Nga"}
            <small>
              {trainer.user
                ? trainer.user.isAdmin
                  ? "Quản trị viên"
                  : trainer.canCreate
                    ? "Tài khoản ra đề"
                    : "Tài khoản làm bài"
                : "Hành trình của riêng bạn"}
            </small>
          </div>
        </div>
      </aside>
      <div className="shell">
        <header>
          <div className="breadcrumb">
            Không gian học tập <span>/</span>
            <strong>{title}</strong>
          </div>
          <div className="header-tools">
            <ThemeSwitch />
            {trainer.user ? (
              <div className="account-actions">
                <span className="account-label" title={trainer.user.username}>
                  {trainer.user.username} ·{" "}
                  {trainer.canCreate ? "Ra đề" : "Làm bài"}
                </span>
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => setSecurityOpen(true)}
                >
                  Bảo mật
                </button>
                <button
                  className="secondary"
                  disabled={busy || trainer.recordingActive}
                  onClick={trainer.logout}
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <span className="header-note">
                Привет! <span aria-hidden="true">☀</span> Hôm nay học một chút
                nhé.
              </span>
            )}
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <footer>
          С любовью к русскому языку <span>·</span> Học chậm cũng được, miễn là
          mỗi ngày.
        </footer>
      </div>
      {trainer.user && <CyrillicKeyboard />}
      {trainer.user && securityOpen && (
        <AccountSecurityDialog onClose={() => setSecurityOpen(false)} />
      )}
    </>
  );
}
