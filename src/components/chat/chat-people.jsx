"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { chatDay, chatTime } from "@/lib/client/chat-dates";
import { pick } from "@/lib/shared/i18n";
import { roleName } from "@/lib/shared/permissions";
import { ChatAvatar } from "./chat-avatar";
import { ChatIcon } from "./chat-icon";

const byRecent = (a, b) =>
  new Date(b.conversation?.updatedAt || 0) -
    new Date(a.conversation?.updatedAt || 0) ||
  a.username.localeCompare(b.username);

/** Everyone the user can write to. `actions` go to the end of the heading. */
export function ChatPeople({ actions }) {
  const { user, lang } = useTrainer();
  const { people, error, refresh, attachment, selected, setSelected } =
    useChat();
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const shown = (people || [])
    .filter((p) => p.username.includes(query))
    .sort(byRecent);
  const online = (people || []).filter((p) => p.online).length;
  return (
    <div className="chat-people">
      <div className="chat-banner">
        <span className="chat-banner-icon">
          <ChatIcon name="chat" />
        </span>
        <div>
          <h1>{pick(lang, "Tin nhắn", "Сообщения")}</h1>
          <p>
            {online
              ? pick(lang, `${online} người đang online`, `В сети: ${online}`)
              : pick(lang, "Hỏi bài và trò chuyện", "Вопросы и общение")}
          </p>
        </div>
        {actions}
      </div>
      {attachment && (
        <p className="status-note">
          {pick(
            lang,
            "Chọn người bạn muốn hỏi về câu này.",
            "Выберите, кому задать вопрос.",
          )}
        </p>
      )}
      <input
        type="search"
        value={search}
        maxLength={40}
        aria-label={pick(lang, "Tìm người", "Поиск")}
        placeholder={pick(lang, "Tìm theo tên…", "Поиск по имени…")}
        onChange={(e) => setSearch(e.target.value)}
      />
      {error && (
        <div className="error" role="alert">
          {error}{" "}
          <button className="secondary" onClick={refresh}>
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </div>
      )}
      {!people && !error && (
        <p className="chat-hint" role="status">
          {pick(lang, "Đang tải…", "Загрузка…")}
        </p>
      )}
      {people && !shown.length && (
        <p className="chat-hint">
          {query
            ? pick(lang, "Không tìm thấy ai.", "Никого не найдено.")
            : pick(lang, "Chưa có ai để nhắn tin.", "Пока некому написать.")}
        </p>
      )}
      <ul>
        {shown.map((p) => (
          <li key={p.id}>
            <button
              className="chat-person"
              aria-current={p.id === selected ? "true" : undefined}
              onClick={() => setSelected(p.id)}
            >
              <ChatAvatar person={p} />
              <span className="chat-person-text">
                <strong>{p.username}</strong>
                <small>
                  {p.conversation
                    ? `${p.conversation.lastMessage.from === user.id ? pick(lang, "Bạn: ", "Вы: ") : ""}${p.conversation.lastMessage.text}`
                    : p.roles.map((r) => roleName(r, lang)).join(", ")}
                </small>
              </span>
              {p.conversation && (
                <span className="chat-person-side">
                  <time dateTime={p.conversation.updatedAt}>
                    {chatDay(p.conversation.updatedAt) === chatDay(Date.now())
                      ? chatTime(p.conversation.updatedAt, lang)
                      : chatDay(p.conversation.updatedAt, lang, true)}
                  </time>
                  {p.conversation.unread > 0 && (
                    <b
                      className="nav-badge"
                      aria-label={pick(
                        lang,
                        `${p.conversation.unread} tin chưa đọc`,
                        `Непрочитанных: ${p.conversation.unread}`,
                      )}
                    >
                      {p.conversation.unread}
                    </b>
                  )}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
