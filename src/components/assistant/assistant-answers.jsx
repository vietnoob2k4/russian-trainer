"use client";

import Link from "next/link";
import { useState } from "react";
import { ChatIcon } from "@/components/chat/chat-icon";
import { speakRussian } from "@/lib/client/speech";
import { pick } from "@/lib/shared/i18n";

// The speech service reads no further than this.
const MAX_SPOKEN = 300;

/** An answer from the site's own knowledge, with the pages it points to. */
export function HelperAnswer({ answer, lang, onLeave }) {
  return (
    <>
      <p>{answer.text}</p>
      {answer.links.length > 0 && (
        <ul className="assistant-links">
          {answer.links.map((link) => (
            <li key={link.href}>
              <Link href={link.href} onClick={onLeave}>
                {link.article && (
                  <small>{pick(lang, "Bài viết", "Статья")}</small>
                )}
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function TranslationAnswer({ answer, lang }) {
  const [copied, setCopied] = useState(false);
  const { direction, source, translation } = answer;
  const toRussian = direction === "vi-ru";
  const russian = toRussian ? translation : source;

  async function copy() {
    try {
      await navigator.clipboard.writeText(translation);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* The browser refused; the text can still be selected. */
    }
  }
  return (
    <>
      <small className="assistant-direction">
        {toRussian
          ? pick(lang, "Việt → Nga", "Вьетнамский → русский")
          : pick(lang, "Nga → Việt", "Русский → вьетнамский")}
      </small>
      <p lang={toRussian ? "ru" : "vi"}>{translation}</p>
      <div className="assistant-tools">
        {russian.length <= MAX_SPOKEN && (
          <button type="button" onClick={() => speakRussian(russian)}>
            <ChatIcon name="listen" />
            {pick(lang, "Nghe tiếng Nga", "Послушать")}
          </button>
        )}
        {/* Browsers offer the clipboard on secure addresses only. */}
        {navigator.clipboard && (
          <button type="button" onClick={copy}>
            <ChatIcon name={copied ? "done" : "copy"} />
            <span aria-live="polite">
              {copied
                ? pick(lang, "Đã chép", "Скопировано")
                : pick(lang, "Sao chép", "Копировать")}
            </span>
          </button>
        )}
      </div>
    </>
  );
}
