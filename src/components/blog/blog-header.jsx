"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { useTrainer } from "@/providers/trainer-provider";
import { ThemeSwitch } from "@/components/layout/theme-switch";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { pick } from "@/lib/shared/i18n";

export function BlogHeader({ showBackToBlog = false }) {
  const { user, lang } = useTrainer();
  const portalHref = user ? "/portal" : "/login";
  const portalLabel = user
    ? pick(
        lang,
        `Cổng người học · ${user.username}`,
        `Портал · ${user.username}`,
      )
    : pick(lang, "Cổng người học", "Вход для учеников");

  return (
    <header className="blog-header">
      <div className="blog-header-inner">
        <div className="blog-brand-group">
          <Link
            className="blog-brand"
            href="/"
            aria-label={pick(
              lang,
              "Russo Blog trang chủ",
              "Russo Блог — главная",
            )}
          >
            <BrandLogo />
          </Link>
          <span className="blog-tag">
            {pick(lang, "BLOG TIẾNG NGA", "БЛОГ РКИ")}
          </span>
        </div>

        <nav
          className="blog-nav"
          aria-label={pick(lang, "Điều hướng blog", "Навигация по блогу")}
        >
          {showBackToBlog ? (
            <Link className="blog-nav-link" href="/">
              {pick(lang, "← Tất cả bài viết", "← Все статьи")}
            </Link>
          ) : (
            <>
              <a className="blog-nav-link" href="#articles">
                {pick(lang, "Bài viết", "Статьи")}
              </a>
              <a className="blog-nav-link" href="#roadmap">
                {pick(lang, "Lộ trình A1–C2", "Маршрут A1–C2")}
              </a>
              <a className="blog-nav-link" href="#tips">
                {pick(lang, "Mẹo đọc chuẩn", "Шпаргалка")}
              </a>
            </>
          )}
        </nav>

        <div className="blog-header-actions">
          <LanguageSwitch compact />
          <ThemeSwitch />
          <Link className="primary blog-portal-btn" href={portalHref}>
            <span>{portalLabel}</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
