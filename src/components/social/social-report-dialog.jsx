"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { ChatDialog } from "@/components/chat/chat-dialog";
import { pick } from "@/lib/shared/i18n";
import { MAX_REPORT, REPORT_REASONS } from "@/lib/shared/social";
import { useSocial } from "./social-provider";

/** Tells the moderators about a post, or a comment on it. */
export function ReportDialog({ post, comment, onClose }) {
  const { lang, notify } = useTrainer();
  const { change } = useSocial();
  const [reason, setReason] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    const answer = await change("report", { post, comment, reason, text });
    setBusy(false);
    if (!answer) return;
    onClose();
    notify(
      pick(
        lang,
        "Đã gửi báo cáo. Người quản lý sẽ xem lại.",
        "Жалоба отправлена. Модератор её рассмотрит.",
      ),
    );
  }
  return (
    <ChatDialog
      title={
        comment
          ? pick(lang, "Báo cáo bình luận", "Жалоба на комментарий")
          : pick(lang, "Báo cáo bài viết", "Жалоба на запись")
      }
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
        <fieldset>
          <legend>
            {pick(
              lang,
              "Có vấn đề gì? Tác giả không biết ai đã báo cáo.",
              "Что не так? Автор не узнает, кто пожаловался.",
            )}
          </legend>
          {Object.entries(REPORT_REASONS).map(([id, name]) => (
            <label key={id} className="social-choice">
              <input
                type="radio"
                name="reason"
                required
                checked={reason === id}
                onChange={() => setReason(id)}
              />
              {pick(lang, ...name)}
            </label>
          ))}
        </fieldset>
        <label>
          {pick(
            lang,
            "Giải thích thêm (không bắt buộc)",
            "Пояснение (необязательно)",
          )}
          <textarea
            rows={3}
            value={text}
            maxLength={MAX_REPORT}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <footer>
          <button className="chat-button is-main" disabled={!reason || busy}>
            {pick(lang, "Gửi báo cáo", "Отправить жалобу")}
          </button>
        </footer>
      </form>
    </ChatDialog>
  );
}
