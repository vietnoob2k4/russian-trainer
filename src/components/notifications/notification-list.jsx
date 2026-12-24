"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { chatWhen } from "@/lib/client/chat-dates";
import { pick } from "@/lib/shared/i18n";
import { describe } from "./notification-kinds";

/** The list of `useNotifications`, in the bell and on the page. */
export function NotificationList({ list, empty, onOpen }) {
  const { lang, navigate } = useTrainer();
  const { rows, hasMore, error, refresh, loadMore, markRead } = list;
  const [expanded, setExpanded] = useState(null);
  return (
    <>
      {error && (
        <p className="header-popover-note" role="alert">
          {error}{" "}
          <button type="button" onClick={refresh}>
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </p>
      )}
      {!rows?.length && !error && (
        <p className="header-popover-note" role="status">
          {rows ? empty : pick(lang, "Đang tải…", "Загрузка…")}
        </p>
      )}
      <ul className="header-popover-list">
        {rows?.map((row) => {
          const { symbol, tone, heading, title, text, url } = describe(
            row,
            lang,
          );
          const isOpen = expanded === row.id;
          return (
            <li key={row.id}>
              <button
                type="button"
                className={`header-popover-item${row.read ? "" : " is-unread"}`}
                aria-expanded={url ? undefined : isOpen}
                onClick={() => {
                  void markRead(row);
                  if (!url) return setExpanded(isOpen ? null : row.id);
                  onOpen?.();
                  navigate(url);
                }}
              >
                <span
                  className={`header-popover-symbol is-${tone}`}
                  aria-hidden="true"
                >
                  {symbol}
                </span>
                <span className="header-popover-text">
                  <small>{heading}</small>
                  <strong>{title}</strong>
                  {text && (
                    <span
                      className={`header-popover-body${isOpen ? " is-open" : ""}`}
                    >
                      {text}
                    </span>
                  )}
                </span>
                <span className="header-popover-side">
                  <time dateTime={row.createdAt}>
                    {chatWhen(row.createdAt, lang)}
                  </time>
                  {!row.read && (
                    <i
                      className="header-popover-dot"
                      role="img"
                      aria-label={pick(lang, "Chưa đọc", "Не прочитано")}
                    />
                  )}
                </span>
              </button>
            </li>
          );
        })}
        {hasMore && (
          <li>
            <button
              type="button"
              className="header-popover-more"
              onClick={loadMore}
            >
              {pick(lang, "Xem thông báo cũ hơn", "Показать ещё")}
            </button>
          </li>
        )}
      </ul>
    </>
  );
}
