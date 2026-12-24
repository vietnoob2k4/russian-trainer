"use client";

import { useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { roleName } from "@/lib/shared/permissions";
import { pick } from "@/lib/shared/i18n";

export function avatarInitials(profile, user) {
  const name = profile?.fullName?.trim();
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  return (user?.username?.[0] || "Я").toUpperCase();
}

export function UserAvatarBadge({
  profile,
  user,
  size = "sm",
  className = "",
}) {
  const color = profile?.avatarColor || "crimson";
  const initials = avatarInitials(profile, user);
  const sizeClass = size === "xl" ? "is-xl" : size === "lg" ? "is-lg" : "";
  return (
    <span
      className={`user-avatar-badge ${sizeClass} tone-${color} ${className}`.trim()}
      aria-hidden="true"
    >
      {profile?.avatarUrl ? (
        <img src={profile.avatarUrl} alt="" className="user-avatar-img" />
      ) : (
        initials
      )}
    </span>
  );
}

export function UserMenu() {
  const { user, profile, busy, recordingActive, navigate, logout, lang } =
    useTrainer();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const displayName = profile?.fullName?.trim() || user.username;
  const roleNames = (user.roles || [])
    .map((role) => roleName(role, lang))
    .join(", ");

  return (
    <div ref={rootRef} className="user-menu">
      <button
        type="button"
        className={`user-menu-trigger${open ? " open" : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={pick(
          lang,
          `Tài khoản ${displayName}`,
          `Профиль ${displayName}`,
        )}
        onClick={() => setOpen((prev) => !prev)}
      >
        <UserAvatarBadge profile={profile} user={user} size="sm" />
        <span className="user-menu-caret" aria-hidden="true">
          {open ? "▴" : "▾"}
        </span>
      </button>

      {open && (
        <div
          className="user-menu-dropdown"
          role="menu"
          aria-label={pick(lang, "Menu tài khoản", "Меню аккаунта")}
        >
          <div className="user-menu-header">
            <UserAvatarBadge profile={profile} user={user} size="lg" />
            <div className="user-menu-identity">
              <strong>{displayName}</strong>
              <span>@{user.username}</span>
              <div className="user-menu-badges">
                {roleNames && (
                  <span className="user-menu-role">{roleNames}</span>
                )}
                {profile?.targetLevel && (
                  <span className="user-menu-level">{profile.targetLevel}</span>
                )}
              </div>
            </div>
          </div>

          <div className="user-menu-divider" role="separator" />

          <button
            type="button"
            role="menuitem"
            className="user-menu-item"
            onClick={() => {
              setOpen(false);
              navigate("/profile");
            }}
          >
            <span className="user-menu-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20a8 8 0 0 1 16 0" />
              </svg>
            </span>
            <span className="user-menu-item-text">
              <strong>
                {pick(lang, "Thông tin cá nhân", "Личный профиль")}
              </strong>
              <small>
                {pick(lang, "Hồ sơ, mục tiêu & bảo mật", "Профиль и пароль")}
              </small>
            </span>
          </button>

          <div className="user-menu-divider" role="separator" />

          <button
            type="button"
            role="menuitem"
            className="user-menu-item is-danger"
            disabled={busy || recordingActive}
            onClick={() => {
              setOpen(false);
              logout();
            }}
          >
            <span className="user-menu-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </span>
            <span className="user-menu-item-text">
              <strong>{pick(lang, "Đăng xuất", "Выйти")}</strong>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
