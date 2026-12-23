"use client";

import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { ThemeSwitch } from "@/components/layout/theme-switch";

export function BlogHeader({ showBackToBlog = false }) {
  const { user } = useTrainer();
  const portalHref = user ? "/portal" : "/login";
  const portalLabel = user
    ? `Cổng người học · ${user.username}`
    : "Cổng người học";

  return (
    <header className="blog-header">
      <div className="blog-header-inner">
        <div className="blog-brand-group">
          <Link
            className="blog-brand"
            href="/"
            aria-label="Russo Blog trang chủ"
          >
            <span className="brand-mark" aria-hidden="true">
              <span className="brand-default">я</span>
              <span className="brand-red-gold">☭</span>
            </span>
            <span className="blog-brand-text">
              russo<span className="brand-dot">.</span>
            </span>
          </Link>
          <span className="blog-tag">BLOG TIẾNG NGA</span>
        </div>

        <nav className="blog-nav" aria-label="Điều hướng blog">
          {showBackToBlog ? (
            <Link className="blog-nav-link" href="/">
              ← Tất cả bài viết
            </Link>
          ) : (
            <>
              <a className="blog-nav-link" href="#articles">
                Bài viết
              </a>
              <a className="blog-nav-link" href="#roadmap">
                Lộ trình A1–C2
              </a>
              <a className="blog-nav-link" href="#tips">
                Mẹo đọc chuẩn
              </a>
            </>
          )}
        </nav>

        <div className="blog-header-actions">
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
