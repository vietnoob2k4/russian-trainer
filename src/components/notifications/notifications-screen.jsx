"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";
import { NotificationList } from "./notification-list";
import { useNotifications } from "./use-notifications";

export function NotificationsScreen() {
  const { lang } = useTrainer();
  const [unreadOnly, setUnreadOnly] = useState(false);
  return (
    <section className="notifications-page">
      <div className="header-popover-head">
        <h2>{pick(lang, "Thông báo", "Уведомления")}</h2>
      </div>
      <div
        className="notifications-filter"
        role="group"
        aria-label={pick(lang, "Lọc", "Фильтр")}
      >
        {[
          [false, pick(lang, "Tất cả", "Все")],
          [true, pick(lang, "Chưa đọc", "Непрочитанные")],
        ].map(([value, label]) => (
          <button
            key={label}
            type="button"
            aria-pressed={unreadOnly === value}
            onClick={() => setUnreadOnly(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {/* Another filter is another list: nothing of the old one may stay. */}
      <Notifications key={String(unreadOnly)} unreadOnly={unreadOnly} />
    </section>
  );
}

function Notifications({ unreadOnly }) {
  const { lang } = useTrainer();
  const list = useNotifications({ unreadOnly });
  return (
    <>
      <NotificationList
        list={list}
        empty={
          unreadOnly
            ? pick(lang, "Bạn đã đọc hết thông báo.", "Всё прочитано.")
            : pick(lang, "Chưa có thông báo nào.", "Уведомлений пока нет.")
        }
      />
      {list.unread > 0 && (
        <div className="header-popover-foot">
          <button type="button" onClick={() => list.markRead()}>
            {pick(
              lang,
              `Đánh dấu ${list.unread} thông báo là đã đọc`,
              `Отметить прочитанными: ${list.unread}`,
            )}
          </button>
        </div>
      )}
    </>
  );
}
