"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { useTrainer } from "@/providers/trainer-provider";
import { ThemeSwitch } from "@/components/layout/theme-switch";
import { HeaderCalendar } from "@/components/layout/header-calendar";
import { MailMenu } from "@/components/layout/mail-menu";
import { NotificationMenu } from "@/components/layout/notification-menu";
import { TopbarScene } from "@/components/layout/topbar-scene";
import { useRussoTheme } from "@/lib/client/theme";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { pick } from "@/lib/shared/i18n";
import { isAdminWorkspaceUser, landingPathFor } from "@/lib/shared/permissions";

export function BlogHeader({
  showBackToBlog = false,
  activeTab = "articles",
  onSelectTab,
}) {
  const { user, lang } = useTrainer();
  const theme = useRussoTheme();
  const isXhcn = theme === "red-gold";
  const [progress, setProgress] = useState(0);
  const blogTabs = [
    { id: "articles", label: pick(lang, "Bài viết", "Статьи") },
    { id: "community", label: pick(lang, "Cộng đồng", "Сообщество") },
    { id: "roadmap", label: pick(lang, "Lộ trình A1–C2", "Маршрут A1–C2") },
    { id: "tips", label: pick(lang, "Mẹo đọc chuẩn", "Шпаргалка") },
    { id: "vocab", label: pick(lang, "Từ mới", "Новые слова") },
  ];

  useEffect(() => {
    if (!showBackToBlog) return;
    const onScroll = () => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable <= 0) {
        setProgress(0);
        return;
      }
      setProgress(
        Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)),
      );
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [showBackToBlog]);

  const hasWorkspace = isAdminWorkspaceUser(user);
  const portalHref = user ? landingPathFor(user) : "/login";
  const portalLabel = user
    ? user.isAdmin
      ? pick(lang, "Khu quản trị", "Админ-панель")
      : hasWorkspace
        ? pick(lang, "Khu quản lý", "Кабинет управления")
        : pick(lang, "Cổng người học", "Портал")
    : pick(lang, "Cổng người học", "Вход для учеников");

  return (
    <header className="blog-header">
      <TopbarScene theme={theme} />
      <div className="blog-header-inner">
        <div className={`blog-brand-group${showBackToBlog ? " has-back" : ""}`}>
          <Link
            className="blog-brand"
            href="/"
            aria-label={pick(
              lang,
              "Russo Blog trang chủ",
              "Блог Russo — главная",
            )}
          >
            <BrandLogo />
          </Link>
          {showBackToBlog ? (
            <Link
              className="blog-back-pill"
              href="/"
              aria-label={pick(lang, "Tất cả bài viết", "Все статьи")}
            >
              <span aria-hidden="true">←</span>
              <span className="label-full">
                {" "}
                {pick(lang, "Tất cả bài viết", "Все статьи")}
              </span>
            </Link>
          ) : (
            <span className="blog-tag">
              {isXhcn
                ? "★ ЖУРНАЛ СССР · 70-е"
                : pick(lang, "BLOG TIẾNG NGA", "БЛОГ РКИ")}
            </span>
          )}
        </div>

        {!showBackToBlog && (
          <nav
            className="blog-nav"
            role="tablist"
            aria-label={pick(lang, "Chuyển tab nội dung blog", "Разделы блога")}
          >
            {blogTabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`blog-nav-link${selected ? " active" : ""}`}
                  onClick={() => onSelectTab?.(tab.id)}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        )}

        <div className="blog-header-actions">
          <HeaderCalendar />
          <LanguageSwitch compact />
          <ThemeSwitch />
          <MailMenu />
          <NotificationMenu />
          <Link className="primary blog-portal-btn" href={portalHref}>
            <span className="label-full">
              {portalLabel}
              {user && (
                <span className="blog-portal-user"> · {user.username}</span>
              )}
            </span>
            <span className="label-short">
              {user
                ? pick(lang, "Vào học", "Портал")
                : pick(lang, "Vào học", "Вход")}
            </span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>

      {showBackToBlog && (
        <div
          className="blog-reading-progress"
          role="progressbar"
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={pick(lang, "Tiến độ đọc bài viết", "Прогресс чтения")}
          style={{ width: `${progress}%` }}
        />
      )}
    </header>
  );
}
