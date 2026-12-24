import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { NOTIFICATIONS_EVENT } from "@/lib/client/constants";

// Accounts without chat have no live connection, so the list is also polled.
const POLL_MS = 60000;

/** The signed-in user's notifications, kept up to date while the tab is seen. */
export function useNotifications({ unreadOnly = false } = {}) {
  const pathname = usePathname();
  const { api } = useTrainer();
  const [rows, setRows] = useState(null);
  const [unread, setUnread] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState("");
  const request = useRef(0);

  const load = useCallback(
    async (before) => {
      const current = ++request.current;
      try {
        const next = await api("/api/notifications", {
          action: "list",
          unreadOnly,
          ...(before ? { before } : {}),
        });
        if (current !== request.current) return;
        setRows((old) => (before ? [...old, ...next.rows] : next.rows));
        setHasMore(next.hasMore);
        setUnread(next.unread);
        setError("");
      } catch (e) {
        if (current === request.current) setError(e.message);
      }
    },
    [api, unreadOnly],
  );
  const refresh = useCallback(() => load(), [load]);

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
      // The bell and the page show the same notifications.
      window.dispatchEvent(new Event(NOTIFICATIONS_EVENT));
    } catch (e) {
      await refresh();
      setError(e.message);
    }
  }

  return {
    rows,
    unread,
    hasMore,
    error,
    refresh,
    loadMore: () => load(rows.at(-1).id),
    markRead,
  };
}
