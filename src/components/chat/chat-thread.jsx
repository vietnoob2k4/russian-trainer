"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { formatDate } from "@/lib/client/constants";
import { chatDay, chatTime } from "@/lib/client/chat-dates";
import { exerciseTypeLabel, pick } from "@/lib/shared/i18n";
import { roleName } from "@/lib/shared/permissions";
import { ChatAvatar } from "./chat-avatar";

/**
 * Puts the newest page into what is already shown. Ids sort by time: messages
 * that arrived while the page was loading stay, and so do older pages unless
 * something is missing in between.
 */
function mergeLatest(shown, page) {
  const last = page.at(-1)?.id || "";
  const start = shown.findIndex((m) => m.id === page[0]?.id);
  return [
    ...shown.slice(0, Math.max(start, 0)),
    ...page,
    ...shown.filter((m) => m.id > last),
  ];
}
const add = (list, message) =>
  list.some((m) => m.id === message.id) ? list : [...list, message];

function QuestionCard({ question: q }) {
  const { lang } = useTrainer();
  return (
    <div className="chat-question">
      <small>
        {q.exam} · {pick(lang, `Câu ${q.number}`, `Вопрос ${q.number}`)} ·{" "}
        {exerciseTypeLabel(q.type, lang)}
      </small>
      {q.context && (
        <details>
          <summary>{pick(lang, "Xem ngữ liệu", "Показать текст")}</summary>
          <p lang="ru">{q.context}</p>
        </details>
      )}
      <strong lang="ru">{q.prompt}</strong>
      <span>
        {pick(lang, "Trả lời: ", "Ответ: ")}
        <span lang="ru">
          {q.answer || pick(lang, "(Chưa trả lời)", "(Нет ответа)")}
        </span>
      </span>
      {q.correction && (
        <span>
          {pick(lang, "Đáp án: ", "Правильный ответ: ")}
          <span lang="ru">{q.correction}</span>
        </span>
      )}
    </div>
  );
}

function dayLabel(value, lang) {
  const day = chatDay(value, lang);
  if (day === chatDay(Date.now(), lang))
    return pick(lang, "Hôm nay", "Сегодня");
  if (day === chatDay(Date.now() - 86400000, lang))
    return pick(lang, "Hôm qua", "Вчера");
  return day;
}

/** One conversation. `actions` go to the end of the heading. */
export function ChatThread({ person, onBack, actions }) {
  const { api, user, lang } = useTrainer();
  const {
    subscribe,
    connections,
    markRead,
    applyMessage,
    setActive,
    attachment,
    setAttachment,
  } = useChat();
  const [messages, setMessages] = useState([]);
  const [loaded, setLoaded] = useState(false);
  // Id of the conversation's first message once a page has reached it; "" when
  // there were none, null while unknown.
  const [firstId, setFirstId] = useState(null);
  const hasMore = loaded && firstId !== "" && messages[0]?.id !== firstId;
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const log = useRef(null);
  // Where to put the scroll position after the next render: stay at the end,
  // or keep the message being read in place when older ones are added above.
  const pinned = useRef(true);
  const heightBefore = useRef(null);
  const id = person.id;

  useEffect(() => {
    let cancelled = false;
    api("/api/chat/messages", { with: id })
      .then((page) => {
        if (cancelled) return;
        setError("");
        setMessages((old) => mergeLatest(old, page.messages));
        setFirstId((old) =>
          page.hasMore ? old || null : page.messages[0]?.id || "",
        );
        setLoaded(true);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [api, id, connections]);

  useEffect(
    () =>
      subscribe((from, message) => {
        if (from === id) setMessages((old) => add(old, message));
      }),
    [subscribe, id],
  );

  useEffect(() => {
    setActive(id);
    return () => setActive(null);
  }, [id, setActive]);

  const unread = person.conversation?.unread || 0;
  useEffect(() => {
    if (unread) markRead(id);
  }, [id, unread, markRead]);

  useLayoutEffect(() => {
    const element = log.current;
    if (!element) return;
    if (heightBefore.current !== null) {
      element.scrollTop += element.scrollHeight - heightBefore.current;
      heightBefore.current = null;
    } else if (pinned.current) element.scrollTop = element.scrollHeight;
  }, [messages]);

  // The on-screen keyboard makes the log shorter; the end stays in view.
  useEffect(() => {
    const element = log.current;
    const observer = new ResizeObserver(() => {
      if (pinned.current) element.scrollTop = element.scrollHeight;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  async function loadOlder() {
    setSending(true);
    try {
      const page = await api("/api/chat/messages", {
        with: id,
        before: messages[0].id,
      });
      heightBefore.current = log.current.scrollHeight;
      setMessages((old) => [...page.messages, ...old]);
      if (!page.hasMore) setFirstId(page.messages[0]?.id);
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  }
  async function send(e) {
    e?.preventDefault();
    if (sending || !text.trim()) return;
    setSending(true);
    setError("");
    try {
      const { message } = await api("/api/chat/send", {
        with: id,
        text,
        ...(attachment
          ? {
              question: {
                attemptId: attachment.attemptId,
                index: attachment.index,
              },
            }
          : {}),
      });
      pinned.current = true;
      setText("");
      setAttachment(null);
      // Usually already here through the live connection.
      setMessages((old) => add(old, message));
      applyMessage(id, message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }
  return (
    <div className="chat-thread">
      <div className="chat-heading">
        <button
          type="button"
          className="chat-back"
          aria-label={pick(lang, "Về danh sách", "К списку")}
          onClick={onBack}
        >
          ←
        </button>
        <ChatAvatar person={person} />
        <div className="chat-heading-text">
          <h2>{person.username}</h2>
          <p>
            {person.roles.map((r) => roleName(r, lang)).join(", ")}
            {person.online && ` · ${pick(lang, "đang online", "в сети")}`}
          </p>
        </div>
        {actions}
      </div>
      <div
        className="chat-log"
        ref={log}
        role="log"
        tabIndex={0}
        aria-label={pick(
          lang,
          `Trò chuyện với ${person.username}`,
          `Переписка с ${person.username}`,
        )}
        onScroll={(e) => {
          const el = e.currentTarget;
          pinned.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 60;
        }}
      >
        {hasMore && (
          <button className="secondary" disabled={sending} onClick={loadOlder}>
            {pick(lang, "Xem tin cũ hơn", "Более ранние")}
          </button>
        )}
        {!loaded && !error && (
          <p className="chat-hint" role="status">
            {pick(lang, "Đang tải…", "Загрузка…")}
          </p>
        )}
        {loaded && !messages.length && (
          <div className="chat-empty">
            <span className="chat-hero" aria-hidden="true" />
            <p>
              {pick(
                lang,
                "Chưa có tin nhắn nào. Hãy gửi lời chào!",
                "Сообщений пока нет. Напишите первым!",
              )}
            </p>
          </div>
        )}
        {messages.map((m, i) => (
          <Fragment key={m.id}>
            {(i === 0 ||
              chatDay(messages[i - 1].createdAt) !== chatDay(m.createdAt)) && (
              <p className="chat-day">
                <span>{dayLabel(m.createdAt, lang)}</span>
              </p>
            )}
            <article
              className={`chat-message ${m.from === user.id ? "own" : ""}`}
            >
              {m.question && <QuestionCard question={m.question} />}
              <p>{m.text}</p>
              <time
                dateTime={m.createdAt}
                title={formatDate(m.createdAt, lang)}
              >
                {chatTime(m.createdAt, lang)}
              </time>
            </article>
          </Fragment>
        ))}
      </div>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {person.canSend ? (
        <form className="chat-form" onSubmit={send}>
          {attachment && (
            <div className="chat-attachment">
              <span>
                {pick(
                  lang,
                  `Kèm câu ${attachment.index + 1}: `,
                  `Вопрос ${attachment.index + 1}: `,
                )}
                <span lang="ru">{attachment.prompt}</span>
              </span>
              <button
                type="button"
                className="secondary"
                aria-label={pick(lang, "Bỏ đính kèm", "Убрать вопрос")}
                onClick={() => setAttachment(null)}
              >
                ×
              </button>
            </div>
          )}
          <textarea
            value={text}
            maxLength={2000}
            rows={2}
            aria-label={pick(lang, "Nội dung tin nhắn", "Текст сообщения")}
            placeholder={pick(lang, "Nhập tin nhắn…", "Напишите сообщение…")}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // Enter also confirms a word in Vietnamese input methods.
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              )
                send(e);
            }}
          />
          <button
            className="chat-send"
            aria-label={pick(lang, "Gửi", "Отправить")}
            title={pick(lang, "Gửi (Enter)", "Отправить (Enter)")}
            disabled={sending || !text.trim()}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M3.4 20.4 21.6 12 3.4 3.6l-.1 6.6L15 12 3.3 13.8z" />
            </svg>
          </button>
        </form>
      ) : (
        <p className="status-note">
          {pick(
            lang,
            "Hiện không thể nhắn tin cho tài khoản này.",
            "Сейчас этому аккаунту нельзя написать.",
          )}
        </p>
      )}
    </div>
  );
}
