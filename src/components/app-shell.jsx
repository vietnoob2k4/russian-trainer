"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTrainer } from "./trainer-provider";
import { ConnectionForm } from "./connection-form";
import { AccountForm } from "./account-form";
import { CyrillicKeyboard } from "./cyrillic-keyboard";

const navigation = [
  ["/", "▦", "Luyện tập"],
  ["/library", "▤", "Kho đề đã lưu"],
  ["/history", "◷", "Lịch sử làm bài"],
  ["/guide", "✧", "Cách học hiệu quả"],
];
export function AppShell({ children }) {
  const pathname = usePathname();
  const trainer = useTrainer();
  const { status, setupSkipped, connected, busy, error } = trainer;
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
          href="/"
          onClick={(e) => {
            e.preventDefault();
            trainer.navigate("/");
          }}
          aria-label="Russo trang chủ"
        >
          <span className="brand-mark">я</span>russo
          <span className="brand-dot">.</span>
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
          {trainer.user ? (
            <div className="account-actions">
              <span className="account-label" title={trainer.user.username}>
                {trainer.user.username} ·{" "}
                {trainer.canCreate ? "Ra đề" : "Làm bài"}
              </span>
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
        </header>
        <main id="main" tabIndex={-1}>
          {!status ? (
            error ? (
              <div className="error" role="alert">
                {error}
              </div>
            ) : (
              <p role="status">Đang kiểm tra kết nối…</p>
            )
          ) : !connected && !setupSkipped ? (
            <ConnectionForm />
          ) : status.authRequired && !trainer.user ? (
            connected ? (
              <AccountForm />
            ) : (
              <ConnectionForm />
            )
          ) : (
            children
          )}
        </main>
        <footer>
          С любовью к русскому языку <span>·</span> Học chậm cũng được, miễn là
          mỗi ngày.
        </footer>
      </div>
      {trainer.user && <CyrillicKeyboard />}
    </>
  );
}
