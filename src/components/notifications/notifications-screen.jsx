"use client";

import { useEffect, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";
import { NotificationList } from "./notification-list";
import { useNotifications } from "./use-notifications";

function urlBase64ToUint8Array(base64) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

function PushToggle() {
  const { lang, notify } = useTrainer();
  const [state, setState] = useState({
    loading: true,
    supported: false,
    enabled: false,
    publicKey: "",
    subscribed: false,
    busy: false,
  });

  useEffect(() => {
    const supported =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;
    if (!supported) {
      setState((s) => ({ ...s, loading: false, supported: false }));
      return;
    }
    let cancelled = false;
    fetch("/api/push/config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) {
          if (!cancelled)
            setState((s) => ({ ...s, loading: false, supported: true }));
          return;
        }
        setState({
          loading: false,
          supported: true,
          enabled: !!data.enabled,
          publicKey: data.publicKey || "",
          subscribed: !!data.subscribed,
          busy: false,
        });
      })
      .catch(() => {
        if (!cancelled)
          setState((s) => ({ ...s, loading: false, supported: true }));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.loading || !state.supported || !state.enabled || !state.publicKey) {
    return null;
  }

  async function toggle() {
    setState((s) => ({ ...s, busy: true }));
    try {
      const reg = await navigator.serviceWorker.ready;
      if (state.subscribed) {
        const current = await reg.pushManager.getSubscription();
        if (current) {
          await fetch("/api/push/unsubscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: current.endpoint }),
          });
          await current.unsubscribe();
        } else {
          await fetch("/api/push/unsubscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({}),
          });
        }
        setState((s) => ({ ...s, subscribed: false, busy: false }));
        notify(
          pick(lang, "Đã tắt thông báo đẩy.", "Push-уведомления выключены."),
        );
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState((s) => ({ ...s, busy: false }));
        notify(
          pick(
            lang,
            "Trình duyệt đã chặn quyền thông báo.",
            "Браузер запретил уведомления.",
          ),
        );
        return;
      }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(state.publicKey),
      });
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscription: sub.toJSON() }),
      });
      if (!res.ok) throw new Error("push failed");
      setState((s) => ({ ...s, subscribed: true, busy: false }));
      notify(
        pick(
          lang,
          "Đã bật thông báo đẩy (nhắc từ vựng & hạn bài).",
          "Push-уведомления включены.",
        ),
      );
    } catch {
      setState((s) => ({ ...s, busy: false }));
      notify(
        pick(
          lang,
          "Không cập nhật được thông báo đẩy.",
          "Не удалось обновить push-уведомления.",
        ),
      );
    }
  }

  return (
    <button
      type="button"
      className="secondary push-toggle-btn"
      disabled={state.busy}
      onClick={toggle}
    >
      {state.subscribed
        ? pick(lang, "🔔 Tắt thông báo đẩy", "🔔 Выкл. push")
        : pick(lang, "🔕 Bật thông báo đẩy", "🔕 Вкл. push")}
    </button>
  );
}

export function NotificationsScreen() {
  const { lang } = useTrainer();
  const [unreadOnly, setUnreadOnly] = useState(false);
  return (
    <section className="notifications-page">
      <div className="header-popover-head">
        <h2>{pick(lang, "Thông báo", "Уведомления")}</h2>
        <PushToggle />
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
