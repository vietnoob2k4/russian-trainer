"use client";

import { useEffect, useId, useRef } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { pick } from "@/lib/shared/i18n";
import { ChatIcon } from "./chat-icon";

/** A modal dialog. The caller shows it by rendering it. */
export function ChatDialog({ title, onClose, className = "", children }) {
  const { lang } = useTrainer();
  const dialog = useRef(null);
  const id = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element.open) element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`chat-dialog ${className}`}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // Browsers may close it without asking first.
      onClose={() => !dialog.current?.open && onClose()}
      onClick={(e) => e.target === dialog.current && onClose()}
      // The chat around it stays open.
      onKeyDown={(e) => e.key === "Escape" && e.stopPropagation()}
    >
      <div className="chat-dialog-body">
        <header>
          <h2 id={id}>{title}</h2>
          <button
            type="button"
            className="chat-round"
            aria-label={pick(lang, "Đóng", "Закрыть")}
            onClick={onClose}
          >
            <ChatIcon name="close" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
