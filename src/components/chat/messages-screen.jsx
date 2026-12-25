"use client";

import "@/styles/chat-thread.css";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { pick } from "@/lib/shared/i18n";
import { ChatPeople } from "./chat-people";
import { ChatThread } from "./chat-thread";

export function MessagesScreen() {
  const { lang } = useTrainer();
  const { enabled, person, setSelected } = useChat();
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
  return (
    <section className={`chat ${person ? "chat-open" : ""}`}>
      <ChatPeople />
      {person ? (
        <ChatThread
          key={person.id}
          person={person}
          onBack={() => setSelected(null)}
        />
      ) : (
        <div className="chat-thread chat-placeholder">
          <span className="chat-hero" aria-hidden="true" />
          <h2>{pick(lang, "Привет! Xin chào!", "Привет!")}</h2>
          <p>
            {pick(
              lang,
              "Chọn một người hoặc một nhóm để bắt đầu trò chuyện.",
              "Выберите собеседника или группу, чтобы начать разговор.",
            )}
          </p>
        </div>
      )}
    </section>
  );
}
