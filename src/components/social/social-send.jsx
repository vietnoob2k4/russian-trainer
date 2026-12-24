"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { ChatDialog } from "@/components/chat/chat-dialog";
import { Picker } from "@/components/chat/chat-dialogs";
import { MAX_TEXT } from "@/lib/shared/chat";
import { pick } from "@/lib/shared/i18n";

/** Sends a post or story to conversations of the chat. */
export function SendDialog({ shared, onClose }) {
  const { lang, notify } = useTrainer();
  const { people, act } = useChat();
  const [chosen, setChosen] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const contacts = (people || []).filter((person) => person.canSend);

  async function send() {
    setBusy(true);
    setError("");
    const failed = [];
    for (const id of chosen) {
      try {
        await act("send", { with: id, text: text.trim(), shared });
      } catch (e) {
        failed.push(id);
        setError(e.message);
      }
    }
    setBusy(false);
    // Those stay chosen, to try them once more.
    if (failed.length) return setChosen(failed);
    onClose();
    notify(pick(lang, "Đã gửi qua tin nhắn.", "Отправлено в чат."));
  }
  return (
    <ChatDialog
      title={pick(lang, "Gửi qua tin nhắn", "Отправить в чат")}
      onClose={onClose}
      className="social-dialog"
    >
      <form
        className="chat-fields"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <Picker
          people={contacts}
          chosen={chosen}
          onChoose={setChosen}
          label={pick(lang, "Gửi đến", "Кому")}
        />
        <label>
          {pick(lang, "Lời nhắn (không bắt buộc)", "Сообщение (необязательно)")}
          <input
            type="text"
            value={text}
            maxLength={MAX_TEXT}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <p className="social-hint">
          {pick(
            lang,
            "Người nhận chỉ mở được nếu bài viết cho phép họ xem.",
            "Получатель откроет запись, только если она ему доступна.",
          )}
        </p>
        {error && (
          <p className="social-error" role="alert">
            {error}
          </p>
        )}
        <footer>
          <button
            className="chat-button is-main"
            disabled={!chosen.length || busy}
          >
            {pick(lang, "Gửi", "Отправить")}
          </button>
        </footer>
      </form>
    </ChatDialog>
  );
}
