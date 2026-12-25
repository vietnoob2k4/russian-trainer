"use client";

import "@/styles/chat-thread.css";
import { useEffect, useRef } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { pick } from "@/lib/shared/i18n";
import { ChatPeople } from "./chat-people";
import { ChatThread } from "./chat-thread";

export function MessagesScreen() {
  const { lang, notify } = useTrainer();
  const { enabled, person, setSelected, act } = useChat();
  const joinedRef = useRef("");

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("invite")?.trim();
    if (!code || joinedRef.current === code) return;
    joinedRef.current = code;
    act("group-join", { code })
      .then((res) => {
        if (res?.id) setSelected(res.id);
        notify?.(
          res?.alreadyMember
            ? pick(lang, "Bạn đã ở trong nhóm này.", "Вы уже в этой группе.")
            : pick(
                lang,
                "Đã tham gia nhóm thành công!",
                "Вы вступили в группу!",
              ),
        );
        const url = new URL(window.location.href);
        url.searchParams.delete("invite");
        window.history.replaceState({}, "", url.pathname + url.search);
      })
      .catch((err) => notify?.(err.message));
  }, [act, enabled, lang, notify, setSelected]);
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
