"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { NOTIFICATIONS_EVENT } from "@/lib/client/constants";
import { chatWhen } from "@/lib/client/chat-dates";
import { pick } from "@/lib/shared/i18n";
import { HeaderPopover } from "./header-popover";

const ICON =
  "M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10zM10 20a2.2 2.2 0 0 0 4 0";
// Accounts without chat have no live connection, so the count is also polled.
const POLL_MS = 60000;

const postUrl = ({ slug }) => `/admin/posts/${encodeURIComponent(slug)}`;
const feedbackUrl = () => "/feedback";

/** Symbol, heading (Vietnamese, Russian) and page of each kind. */
const KINDS = {
  announcement: {
    symbol: "📣",
    heading: ["Thông báo chung", "Объявление"],
  },
  feedback_new: {
    symbol: "💡",
    heading: ["Có góp ý mới", "Новый отзыв"],
    url: () => "/admin/feedback",
  },
  feedback_reply: {
    symbol: "💬",
    heading: ["Góp ý của bạn được trả lời", "Ответ на ваш отзыв"],
    url: feedbackUrl,
  },
  feedback_done: {
    symbol: "✅",
    heading: ["Góp ý của bạn đã được xử lý", "Ваш отзыв обработан"],
    url: feedbackUrl,
  },
  post_submitted: {
    symbol: "📝",
    heading: ["Bài viết chờ duyệt", "Статья ждёт проверки"],
    url: postUrl,
  },
  post_approve: {
    symbol: "✅",
    heading: ["Bài viết của bạn được duyệt", "Ваша статья одобрена"],
    url: postUrl,
  },
  post_reject: {
    symbol: "↩️",
    heading: ["Bài viết của bạn bị từ chối", "Ваша статья отклонена"],
    url: postUrl,
  },
  post_hide: {
    symbol: "🙈",
    heading: ["Bài viết của bạn bị ẩn", "Ваша статья скрыта"],
    url: postUrl,
  },
};
const UNKNOWN = { symbol: "🔔", heading: ["Thông báo", "Уведомление"] };

export function NotificationMenu() {
  const { user } = useTrainer();
  // Another account must not start with the list of the one before.
  return user ? <Notifications key={user.id} /> : null;
}

function Notifications() {
  const pathname = usePathname();
  const { user, lang, api, navigate } = useTrainer();
  const [rows, setRows] = useState(null);
  const [unread, setUnread] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [writing, setWriting] = useState(false);
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const current = ++request.current;
    try {
      const next = await api("/api/notifications", { action: "list" });
      if (current !== request.current) return;
      setRows(next.rows);
      setHasMore(next.hasMore);
      setUnread(next.unread);
      setError("");
    } catch (e) {
      if (current === request.current) setError(e.message);
    }
  }, [api]);

  useEffect(() => {
    void refresh();
  }, [refresh, pathname]);

  useEffect(() => {
    const whenVisible = () => {
      if (!document.hidden) void refresh();
    };
    const timer = setInterval(whenVisible, POLL_MS);
    window.addEventListener(NOTIFICATIONS_EVENT, whenVisible);
    document.addEventListener("visibilitychange", whenVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_EVENT, whenVisible);
      document.removeEventListener("visibilitychange", whenVisible);
    };
  }, [refresh]);

  async function loadMore() {
    const current = ++request.current;
    try {
      const next = await api("/api/notifications", {
        action: "list",
        before: rows.at(-1).id,
      });
      if (current !== request.current) return;
      setRows([...rows, ...next.rows]);
      setHasMore(next.hasMore);
      setUnread(next.unread);
    } catch (e) {
      setError(e.message);
    }
  }

  /** Marks `row`, or everything, as read. */
  async function markRead(row) {
    if (row?.read) return;
    // A list that is still on its way does not know about this yet.
    request.current++;
    setRows((old) =>
      old?.map((r) => (!row || r.id === row.id ? { ...r, read: true } : r)),
    );
    setUnread((n) => (row ? Math.max(0, n - 1) : 0));
    try {
      await api("/api/notifications", {
        action: "read",
        ...(row ? { id: row.id } : {}),
      });
    } catch (e) {
      await refresh();
      setError(e.message);
    }
  }

  const title = pick(lang, "Thông báo", "Уведомления");
  return (
    <HeaderPopover
      icon={ICON}
      title={title}
      count={unread}
      label={
        unread
          ? pick(
              lang,
              `Thông báo, ${unread} mục chưa đọc`,
              `Уведомления, непрочитанных: ${unread}`,
            )
          : title
      }
    >
      {(close) => (
        <>
          <div className="header-popover-head">
            <h2>{title}</h2>
            {unread > 0 && (
              <button type="button" onClick={() => markRead()}>
                {pick(lang, "Đọc tất cả", "Прочитать все")}
              </button>
            )}
          </div>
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
              {rows
                ? pick(lang, "Chưa có thông báo nào.", "Уведомлений пока нет.")
                : pick(lang, "Đang tải…", "Загрузка…")}
            </p>
          )}
          <ul className="header-popover-list">
            {rows?.map((row) => {
              const { symbol, heading, url } = KINDS[row.kind] || UNKNOWN;
              const { data } = row;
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
                      close();
                      navigate(url(data));
                    }}
                  >
                    <span className="header-popover-symbol" aria-hidden="true">
                      {symbol}
                    </span>
                    <span className="header-popover-text">
                      <small>
                        {pick(lang, ...heading)}
                        {data.by && ` · ${data.by}`}
                      </small>
                      <strong>
                        {pick(lang, data.title, data.titleRu || data.title)}
                      </strong>
                      {data.text && (
                        <span
                          className={`header-popover-body${isOpen ? " is-open" : ""}`}
                        >
                          {data.text}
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
          {user.isAdmin && (
            <div className="header-popover-foot">
              {writing ? (
                <AnnouncementForm onClose={() => setWriting(false)} />
              ) : (
                <button type="button" onClick={() => setWriting(true)}>
                  {pick(
                    lang,
                    "Gửi thông báo tới mọi người",
                    "Отправить объявление всем",
                  )}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </HeaderPopover>
  );
}

function AnnouncementForm({ onClose }) {
  const { lang, api } = useTrainer();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState(null);

  async function send(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { recipients } = await api("/api/notifications", {
        action: "announce",
        title,
        text,
      });
      setSentTo(recipients);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (sentTo !== null)
    return (
      <p className="header-popover-note" role="status">
        {pick(
          lang,
          `Đã gửi tới ${sentTo} tài khoản.`,
          `Отправлено аккаунтам: ${sentTo}.`,
        )}{" "}
        <button type="button" onClick={onClose}>
          {pick(lang, "Đóng", "Закрыть")}
        </button>
      </p>
    );
  return (
    <form className="header-popover-form" onSubmit={send}>
      <input
        autoFocus
        required
        maxLength={120}
        value={title}
        aria-label={pick(lang, "Tiêu đề", "Заголовок")}
        placeholder={pick(lang, "Tiêu đề", "Заголовок")}
        onChange={(e) => setTitle(e.target.value)}
      />
      <textarea
        required
        rows={3}
        maxLength={1000}
        value={text}
        aria-label={pick(lang, "Nội dung", "Текст")}
        placeholder={pick(
          lang,
          "Nội dung gửi tới mọi tài khoản…",
          "Текст для всех аккаунтов…",
        )}
        onChange={(e) => setText(e.target.value)}
      />
      {error && (
        <p className="header-popover-note" role="alert">
          {error}
        </p>
      )}
      <div>
        <button type="button" className="secondary" onClick={onClose}>
          {pick(lang, "Hủy", "Отмена")}
        </button>
        <button type="submit" className="primary" disabled={busy}>
          {pick(lang, "Gửi", "Отправить")}
        </button>
      </div>
    </form>
  );
}
