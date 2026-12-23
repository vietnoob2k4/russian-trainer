"use client";

import { useEffect, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { pick } from "@/lib/shared/i18n";
import { roleName } from "@/lib/shared/permissions";
import { ChatThread } from "./chat-thread";

const byRecent = (a, b) =>
  new Date(b.conversation?.updatedAt || 0) -
    new Date(a.conversation?.updatedAt || 0) ||
  a.username.localeCompare(b.username);

export function MessagesScreen() {
  const { user, lang } = useTrainer();
  const { enabled, people, error, refresh, attachment, setActive } = useChat();
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState("");
  const person = people?.find((p) => p.id === selected);
  const openId = person?.id || null;
  useEffect(() => {
    setActive(openId);
    return () => setActive(null);
  }, [openId, setActive]);
  if (!enabled)
    return (
      <section className="panel empty">
        <h2>
          {pick(
            lang,
            "Tài khoản của bạn chưa được cấp quyền nhắn tin.",
            "У вашего аккаунта нет доступа к сообщениям.",
          )}
        </h2>
      </section>
    );
  const query = search.trim().toLowerCase();
  const shown = (people || [])
    .filter((p) => p.username.includes(query))
    .sort(byRecent);
  return (
    <section className={`panel chat ${person ? "chat-open" : ""}`}>
      <div className="chat-people">
        <h1>{pick(lang, "Tin nhắn", "Сообщения")}</h1>
        {attachment && !person && (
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
          <p role="status">{pick(lang, "Đang tải…", "Загрузка…")}</p>
        )}
        {people && !shown.length && (
          <p className="tiny">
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
                <span className={`avatar ${p.online ? "online" : ""}`}>
                  {p.username[0].toUpperCase()}
                </span>
                <span className="chat-person-text">
                  <strong>{p.username}</strong>
                  <small>
                    {p.conversation
                      ? `${p.conversation.lastMessage.from === user.id ? pick(lang, "Bạn: ", "Вы: ") : ""}${p.conversation.lastMessage.text}`
                      : p.roles.map((r) => roleName(r, lang)).join(", ")}
                  </small>
                </span>
                {p.conversation?.unread > 0 && (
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
              </button>
            </li>
          ))}
        </ul>
      </div>
      {person ? (
        <ChatThread
          key={person.id}
          person={person}
          onBack={() => setSelected(null)}
        />
      ) : (
        <div className="chat-thread chat-placeholder">
          <p>
            {pick(
              lang,
              "Chọn một người để bắt đầu trò chuyện.",
              "Выберите собеседника, чтобы начать разговор.",
            )}
          </p>
        </div>
      )}
    </section>
  );
}
