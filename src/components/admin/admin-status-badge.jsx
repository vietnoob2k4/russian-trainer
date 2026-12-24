"use client";

import { pick } from "@/lib/shared/i18n";

export function PostStatusBadge({ status, lang }) {
  const map = {
    published: {
      cls: "is-success",
      vi: "Đã xuất bản",
      ru: "Опубликовано",
      dot: "●",
    },
    pending: {
      cls: "is-warning",
      vi: "Chờ duyệt",
      ru: "На проверке",
      dot: "◔",
    },
    rejected: {
      cls: "is-danger",
      vi: "Từ chối",
      ru: "Отклонено",
      dot: "✕",
    },
    draft: {
      cls: "is-muted",
      vi: "Bản nháp",
      ru: "Черновик",
      dot: "○",
    },
    hidden: {
      cls: "is-muted",
      vi: "Đã ẩn",
      ru: "Скрыто",
      dot: "◌",
    },
  };
  const item = map[status] || map.published;
  return (
    <span className={`admin-status-pill ${item.cls}`}>
      <span aria-hidden="true">{item.dot}</span>
      <span>{pick(lang, item.vi, item.ru)}</span>
    </span>
  );
}

export function UserStatusBadge({ user, lang }) {
  if (user?.disabled) {
    return (
      <span className="admin-status-pill is-danger">
        <span aria-hidden="true">✕</span>
        <span>{pick(lang, "Đã khóa", "Заблокирован")}</span>
      </span>
    );
  }
  if (user?.lockedUntil) {
    return (
      <span className="admin-status-pill is-warning">
        <span aria-hidden="true">!</span>
        <span>{pick(lang, "Tạm khóa", "Врем. блок")}</span>
      </span>
    );
  }
  return (
    <span className="admin-status-pill is-success">
      <span aria-hidden="true">●</span>
      <span>{pick(lang, "Hoạt động", "Активен")}</span>
    </span>
  );
}
