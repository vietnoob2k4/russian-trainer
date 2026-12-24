"use client";

import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { ChatAvatar } from "@/components/chat/chat-avatar";
import { chatWhen } from "@/lib/client/chat-dates";
import { lastLine, titleOf } from "@/lib/client/chat-names";
import { pick } from "@/lib/shared/i18n";
import { HeaderPopover } from "./header-popover";

const ICON =
  "M4 5.5h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM3.5 7l8.5 6.5L20.5 7";
const SHOWN = 6;

/** The latest conversations; the messages themselves open on /messages. */
export function MailMenu() {
  const { user, lang, navigate } = useTrainer();
  const { enabled, people, error, refresh, unread, setSelected } = useChat();
  if (!user || !enabled) return null;

  const conversations = (people || [])
    .filter((person) => person.conversation && !person.archived)
    .sort(
      (a, b) =>
        new Date(b.conversation.updatedAt) - new Date(a.conversation.updatedAt),
    )
    .slice(0, SHOWN);
  const title = pick(lang, "Hòm thư", "Почта");

  return (
    <HeaderPopover
      className="mail-menu"
      icon={ICON}
      title={title}
      count={unread}
      label={
        unread
          ? pick(
              lang,
              `Hòm thư, ${unread} tin chưa đọc`,
              `Почта, непрочитанных: ${unread}`,
            )
          : title
      }
    >
      {(close) => {
        const open = (id) => {
          close();
          setSelected(id);
          navigate("/messages");
        };
        return (
          <>
            <div className="header-popover-head">
              <h2>{title}</h2>
              <button type="button" onClick={() => open(null)}>
                {pick(lang, "Soạn tin mới", "Написать")}
              </button>
            </div>
            {error ? (
              <p className="header-popover-note" role="alert">
                {error}{" "}
                <button type="button" onClick={refresh}>
                  {pick(lang, "Thử lại", "Повторить")}
                </button>
              </p>
            ) : (
              !conversations.length && (
                <p className="header-popover-note" role="status">
                  {people
                    ? pick(
                        lang,
                        "Chưa có cuộc trò chuyện nào.",
                        "Переписок пока нет.",
                      )
                    : pick(lang, "Đang tải…", "Загрузка…")}
                </p>
              )
            )}
            <ul className="header-popover-list">
              {conversations.map((person) => {
                const { updatedAt, unread } = person.conversation;
                return (
                  <li key={person.id}>
                    <button
                      type="button"
                      className={`header-popover-item${unread ? " is-unread" : ""}`}
                      onClick={() => open(person.id)}
                    >
                      <ChatAvatar person={person} />
                      <span className="header-popover-text">
                        <strong>{titleOf(person)}</strong>
                        <span className="header-popover-line">
                          {lastLine(person, user.id, lang)}
                        </span>
                      </span>
                      <span className="header-popover-side">
                        <time dateTime={updatedAt}>
                          {chatWhen(updatedAt, lang)}
                        </time>
                        {unread > 0 && (
                          <b
                            className="nav-badge"
                            aria-label={pick(
                              lang,
                              `${unread} tin chưa đọc`,
                              `Непрочитанных: ${unread}`,
                            )}
                          >
                            {unread}
                          </b>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="header-popover-foot">
              <button
                type="button"
                onClick={() => {
                  close();
                  navigate("/messages");
                }}
              >
                {pick(lang, "Mở toàn bộ hòm thư", "Открыть все сообщения")}
              </button>
            </div>
          </>
        );
      }}
    </HeaderPopover>
  );
}
