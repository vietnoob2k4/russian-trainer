"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { useTrainer } from "@/providers/trainer-provider";
import { ThemeSwitch, useRussoTheme } from "@/components/layout/theme-switch";

const BLOG_TABS = [
  { id: "articles", label: "Bài viết" },
  { id: "roadmap", label: "Lộ trình A1–C2" },
  { id: "tips", label: "Mẹo đọc chuẩn" },
];

export function BlogHeader({
  showBackToBlog = false,
  activeTab = "articles",
  onSelectTab,
}) {
  const { user } = useTrainer();
  const theme = useRussoTheme();
  const isXhcn = theme === "red-gold";
  const [progress, setProgress] = useState(0);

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
            <BrandLogo />
          </Link>
          {showBackToBlog ? (
            <Link className="blog-back-pill" href="/">
              ← Tất cả bài viết
            </Link>
          ) : (
            <span className="blog-tag">
              {isXhcn ? "★ ЖУРНАЛ СССР · 70-е" : "BLOG TIẾNG NGA"}
            </span>
          )}
        </div>

        {!showBackToBlog && (
          <nav
            className="blog-nav"
            role="tablist"
            aria-label="Chuyển tab nội dung blog"
          >
            {BLOG_TABS.map((tab) => {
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
          <ThemeSwitch />
          <Link className="primary blog-portal-btn" href={portalHref}>
            <span>{portalLabel}</span>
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
          aria-label="Tiến độ đọc bài viết"
          style={{ width: `${progress}%` }}
        />
      )}
    </header>
  );
}
