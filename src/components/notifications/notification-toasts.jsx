"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";
import { describe } from "./notification-kinds";

const SHOWN = 3;
const SHOW_MS = 8000;

/**
 * Popups for what arrives while the page is open; what was there before only
 * counts on the bell. They wait while someone is doing an exam.
 */
export function NotificationToasts({ rows, onRead }) {
  const { lang, navigate } = useTrainer();
  const onExam = usePathname() === "/exam";
  const [waiting, setWaiting] = useState([]);
  const newest = useRef(null);

  useEffect(() => {
    if (!rows) return;
    const last = newest.current;
    // Ids sort by time. The newest one can also be withdrawn again.
    const first = rows[0]?.id || "";
    newest.current = last > first ? last : first;
    // Read or withdrawn in the meantime; older ones may be on the next page.
    const unread = new Set(rows.filter((r) => !r.read).map((r) => r.id));
    const oldest = rows.at(-1)?.id || "";
    setWaiting((old) => [
      ...old.filter((row) => unread.has(row.id) || row.id < oldest),
      ...(last === null ? [] : rows.filter((r) => !r.read && r.id > last)),
    ]);
  }, [rows]);

  if (!waiting.length || onExam) return null;
  const drop = (row) =>
    setWaiting((old) => old.filter((other) => other.id !== row.id));
  const more = waiting.length - SHOWN;
  return createPortal(
    <div className="notification-toasts" role="status">
      {waiting.slice(0, SHOWN).map((row) => (
        <Toast
          key={row.id}
          row={row}
          onOpen={(url) => {
            drop(row);
            void onRead(row);
            navigate(url || "/notifications");
          }}
          onSeen={() => {
            drop(row);
            void onRead(row);
          }}
          onTimeout={() => drop(row)}
        />
      ))}
      {more > 0 && (
        <button
          type="button"
          className="notification-toasts-more"
          onClick={() => {
            setWaiting([]);
            navigate("/notifications");
          }}
        >
          {pick(
            lang,
            `Còn ${more} thông báo mới khác`,
            `Ещё уведомлений: ${more}`,
          )}
        </button>
      )}
    </div>,
    document.body,
  );
}

function Toast({ row, onOpen, onSeen, onTimeout }) {
  const { lang } = useTrainer();
  const { symbol, tone, alert, heading, title, text, url } = describe(
    row,
    lang,
  );
  const [held, setHeld] = useState(false);
  const timeout = useRef(onTimeout);
  timeout.current = onTimeout;
  useEffect(() => {
    if (alert || held) return;
    const timer = setTimeout(() => timeout.current(), SHOW_MS);
    return () => clearTimeout(timer);
  }, [alert, held]);
  return (
    <div
      className={`notification-toast is-${tone}`}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <button
        type="button"
        className="header-popover-item"
        onClick={() => onOpen(url)}
      >
        <span className={`header-popover-symbol is-${tone}`} aria-hidden="true">
          {symbol}
        </span>
        <span className="header-popover-text">
          <small>{heading}</small>
          <strong>{title}</strong>
          {text && <span className="header-popover-body">{text}</span>}
        </span>
      </button>
      <button
        type="button"
        className="notification-toast-seen"
        onClick={onSeen}
      >
        {pick(lang, "Đã xem", "Понятно")}
      </button>
    </div>
  );
}
