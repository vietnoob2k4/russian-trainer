"use client";

import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { pick } from "@/lib/shared/i18n";
import { ChatIcon } from "./chat-icon";

const ChatPeople = dynamic(() =>
  import("./chat-people").then((m) => m.ChatPeople),
);
const ChatThread = dynamic(() =>
  import("./chat-thread").then((m) => m.ChatThread),
);

/** Floating chat on every page except the full chat page. */
export function ChatWidget() {
  const pathname = usePathname();
  const { lang, navigate } = useTrainer();
  const { enabled, unread, person, setSelected, panel, setPanel } = useChat();
  const open = panel === "chat";
  const launcher = useRef(null);
  const onChatPage = pathname === "/messages";
  useEffect(() => {
    if (onChatPage) setPanel((now) => (now === "chat" ? null : now));
  }, [onChatPage, setPanel]);
  if (!enabled || onChatPage || pathname === "/login") return null;

  function close() {
    setPanel(null);
    launcher.current?.focus();
  }
  const actions = (
    <>
      <button
        type="button"
        aria-label={pick(lang, "Mở trang tin nhắn", "Открыть страницу чата")}
        title={pick(lang, "Mở rộng", "Развернуть")}
        // The page opens with the same conversation.
        onClick={() => navigate("/messages")}
      >
        <ChatIcon name="expand" />
      </button>
      <button
        type="button"
        aria-label={pick(lang, "Đóng khung chat", "Закрыть чат")}
        title={pick(lang, "Đóng", "Закрыть")}
        onClick={close}
      >
        <ChatIcon name="close" />
      </button>
    </>
  );
  return (
    <>
      {open && (
        <section
          id="chat-widget"
          className="chat-widget"
          aria-label={pick(lang, "Khung chat nhỏ", "Мини-чат")}
          onKeyDown={(e) => e.key === "Escape" && close()}
        >
          {person ? (
            <ChatThread
              key={person.id}
              person={person}
              onBack={() => setSelected(null)}
              actions={actions}
            />
          ) : (
            <ChatPeople actions={actions} />
          )}
        </section>
      )}
      <button
        ref={launcher}
        type="button"
        className={`chat-launcher ${unread ? "has-unread" : ""}`}
        aria-label={
          open
            ? pick(lang, "Đóng khung chat", "Закрыть чат")
            : unread
              ? pick(
                  lang,
                  `Mở chat, ${unread} tin chưa đọc`,
                  `Открыть чат, непрочитанных: ${unread}`,
                )
              : pick(lang, "Mở chat", "Открыть чат")
        }
        title={pick(lang, "Tin nhắn", "Сообщения")}
        aria-expanded={open}
        aria-controls="chat-widget"
        onClick={() => setPanel(open ? null : "chat")}
      >
        <ChatIcon name="chat" />
        {unread > 0 && (
          <b className="nav-badge" aria-hidden="true">
            {unread > 99 ? "99+" : unread}
          </b>
        )}
      </button>
    </>
  );
}
