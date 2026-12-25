"use client";

import Link from "next/link";
import { useState } from "react";
import { ChatIcon } from "@/components/chat/chat-icon";
import { SaveVocabButton } from "@/components/vocab/save-vocab-button";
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
        {russian.length <= 120 && (
          <SaveVocabButton
            word={russian}
            meaning={toRussian ? source : translation}
            source="assistant-translate"
            className="assistant-vocab-btn"
            compact
          />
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

export function AnalyzerAnswer({ answer, lang }) {
  return (
    <div className="assistant-analyze">
      <p className="tiny">
        {answer.summary}{" "}
        {answer.engine === "offline"
          ? pick(lang, "(Chế độ ngoại tuyến)", "(Офлайн)")
          : "(AI)"}
      </p>
      {answer.translation && (
        <p className="assistant-analyze-trans">{answer.translation}</p>
      )}
      {Array.isArray(answer.tokens) && answer.tokens.length > 0 && (
        <ul className="assistant-token-list">
          {answer.tokens.map((tok, i) => (
            <li key={`${tok.word}-${i}`}>
              <strong lang="ru">{tok.word}</strong> · <span>{tok.role}</span>
              <div className="tiny">
                {tok.grammar}
                {tok.meaning ? ` — ${tok.meaning}` : ""}
              </div>
            </li>
          ))}
        </ul>
      )}
      {answer.tip && <p className="tiny assistant-tip">{answer.tip}</p>}
      <div className="assistant-tools">
        {answer.source?.length <= MAX_SPOKEN && (
          <button type="button" onClick={() => speakRussian(answer.source)}>
            <ChatIcon name="listen" />
            {pick(lang, "Nghe câu", "Послушать")}
          </button>
        )}
        {answer.source?.length <= 120 && (
          <SaveVocabButton
            word={answer.source}
            meaning={answer.translation || ""}
            source="assistant-analyze"
            className="assistant-vocab-btn"
            compact
          />
        )}
      </div>
    </div>
  );
}

export function RoleplayAnswer({ answer, lang, onHint }) {
  return (
    <div className="assistant-roleplay">
      <p lang="ru">{answer.reply}</p>
      {answer.replyVi && <p className="tiny">{answer.replyVi}</p>}
      {answer.correction && (
        <p className="tiny assistant-tip">{answer.correction}</p>
      )}
      <div className="assistant-tools">
        {answer.reply?.length <= MAX_SPOKEN && (
          <button
            type="button"
            onClick={() => speakRussian(answer.reply.replace(/\u0301/g, ""))}
          >
            <ChatIcon name="listen" />
            {pick(lang, "Nghe", "Звук")}
          </button>
        )}
        {answer.reply?.length <= 120 && (
          <SaveVocabButton
            word={answer.reply}
            meaning={answer.replyVi || ""}
            source="assistant-roleplay"
            className="assistant-vocab-btn"
            compact
          />
        )}
      </div>
      {Array.isArray(answer.hints) && answer.hints.length > 0 && onHint && (
        <div className="assistant-suggestions">
          {answer.hints.map((h) => (
            <button key={h} type="button" onClick={() => onHint(h)}>
              {h}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
