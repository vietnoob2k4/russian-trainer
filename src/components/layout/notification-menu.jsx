"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { NotificationList } from "@/components/notifications/notification-list";
import { NotificationToasts } from "@/components/notifications/notification-toasts";
import { useNotifications } from "@/components/notifications/use-notifications";
import { pick } from "@/lib/shared/i18n";
import { HeaderPopover } from "./header-popover";

const ICON =
  "M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10zM10 20a2.2 2.2 0 0 0 4 0";

export function NotificationMenu() {
  const { user } = useTrainer();
  // Another account must not start with the list of the one before.
  return user ? <Notifications key={user.id} /> : null;
}

function Notifications() {
  const { user, lang, navigate } = useTrainer();
  const list = useNotifications();
  const { rows, unread, markRead } = list;
  const [writing, setWriting] = useState(false);
  const title = pick(lang, "Thông báo", "Уведомления");
  return (
    <>
      <NotificationToasts rows={rows} onRead={markRead} />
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
            <NotificationList
              list={list}
              empty={pick(
                lang,
                "Chưa có thông báo nào.",
                "Уведомлений пока нет.",
              )}
              onOpen={close}
            />
            <div className="header-popover-foot">
              {writing ? (
                <AnnouncementForm onClose={() => setWriting(false)} />
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      close();
                      navigate("/notifications");
                    }}
                  >
                    {pick(lang, "Xem tất cả thông báo", "Все уведомления")}
                  </button>
                  {user.isAdmin && (
                    <button type="button" onClick={() => setWriting(true)}>
                      {pick(
                        lang,
                        "Gửi thông báo tới mọi người",
                        "Отправить объявление всем",
                      )}
                    </button>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </HeaderPopover>
    </>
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
