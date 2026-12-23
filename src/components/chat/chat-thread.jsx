"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { formatDate } from "@/lib/client/constants";
import { exerciseTypeLabel, pick } from "@/lib/shared/i18n";
import { roleName } from "@/lib/shared/permissions";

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

export function ChatThread({ person, onBack }) {
  const { api, user, lang } = useTrainer();
  const {
    subscribe,
    connections,
    markRead,
    applyMessage,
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
          className="secondary chat-back"
          aria-label={pick(lang, "Về danh sách", "К списку")}
          onClick={onBack}
        >
          ←
        </button>
        <div>
          <h2>{person.username}</h2>
          <p className="tiny">
            {person.roles.map((r) => roleName(r, lang)).join(", ")}
            {person.online && ` · ${pick(lang, "đang online", "в сети")}`}
          </p>
        </div>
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
          <p role="status">{pick(lang, "Đang tải…", "Загрузка…")}</p>
        )}
        {loaded && !messages.length && (
          <p className="tiny">
            {pick(
              lang,
              "Chưa có tin nhắn nào. Hãy gửi lời chào!",
              "Сообщений пока нет. Напишите первым!",
            )}
          </p>
        )}
        {messages.map((m) => (
          <article
            key={m.id}
            className={`chat-message ${m.from === user.id ? "own" : ""}`}
          >
            {m.question && <QuestionCard question={m.question} />}
            <p>{m.text}</p>
            <time dateTime={m.createdAt}>{formatDate(m.createdAt, lang)}</time>
          </article>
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
          <button className="primary" disabled={sending || !text.trim()}>
            {pick(lang, "Gửi", "Отправить")}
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
