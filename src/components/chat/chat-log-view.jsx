"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { chatDay } from "@/lib/client/chat-dates";
import { isRun, readersByMessage } from "@/lib/client/chat-log";
import { nameIn, titleOf } from "@/lib/client/chat-names";
import { pick } from "@/lib/shared/i18n";
import { ChatAvatar } from "./chat-avatar";
import { ChatIcon } from "./chat-icon";
import { ChatMessage } from "./chat-message";
import { ChatSticker } from "./chat-sticker";

// How close to an end the next page starts to load.
const NEAR_PX = 400;
const AT_END_PX = 60;
const MAX_FACES = 6;
const GREETING = "Здравствуйте!";

function dayLabel(value, lang) {
  const day = chatDay(value, lang);
  if (day === chatDay(Date.now(), lang))
    return pick(lang, "Hôm nay", "Сегодня");
  if (day === chatDay(Date.now() - 86400000, lang))
    return pick(lang, "Hôm qua", "Вчера");
  return day;
}

/** Small pictures of who has read until here. */
function Readers({ ids, person, lang }) {
  const people = ids.map((id) => ({
    ...(person.members?.find((member) => member.id === id) || person),
    kind: "person",
    online: false,
  }));
  const names = ids.map((id) => nameIn(person, id)).join(", ");
  const title = pick(lang, `${names} đã xem`, `Прочитано: ${names}`);
  return (
    <p className="chat-seen" title={title} aria-label={title}>
      {people.slice(0, MAX_FACES).map((reader) => (
        <ChatAvatar key={reader.id} person={reader} />
      ))}
      {people.length > MAX_FACES && `+${people.length - MAX_FACES}`}
    </p>
  );
}

/** A message that has not arrived yet, or could not be sent. */
function Pending({ item, lang, onRetry, onDiscard }) {
  const { content, files, error, progress } = item;
  return (
    <div className="chat-row own is-first is-last is-pending">
      <div className="chat-row-body">
        {content.sticker ? (
          <ChatSticker id={content.sticker} />
        ) : (
          <article className="chat-message own">
            {files.map((file, i) =>
              file.kind === "image" ? (
                <img
                  key={i}
                  className="chat-pending-picture"
                  src={file.url}
                  alt={file.name}
                />
              ) : (
                <p key={i}>
                  {file.kind === "audio" && !file.url
                    ? pick(lang, "Tin nhắn thoại", "Голосовое сообщение")
                    : file.name}
                </p>
              ),
            )}
            {(content.text || content.poll) && (
              <p>{content.text || content.poll.question}</p>
            )}
            {content.e2ee && (
              <p className="is-e2ee-msg">
                {pick(lang, "🔒 Tin nhắn mã hóa đầu cuối", "🔒 Зашифровано")}
              </p>
            )}
            {content.place && <p>{pick(lang, "Vị trí", "Геопозиция")}</p>}
            {files.length > 0 && !error && (
              <progress value={progress} aria-hidden="true" />
            )}
          </article>
        )}
        {error ? (
          <small className="chat-failed" role="alert">
            {error}{" "}
            <button type="button" onClick={onRetry}>
              {pick(lang, "Gửi lại", "Повторить")}
            </button>{" "}
            <button type="button" onClick={onDiscard}>
              {pick(lang, "Bỏ", "Удалить")}
            </button>
          </small>
        ) : (
          <small className="chat-state" role="status">
            {pick(lang, "Đang gửi…", "Отправка…")}
          </small>
        )}
      </div>
    </div>
  );
}

function Typing({ ids, person, lang }) {
  const names = ids.map((id) => nameIn(person, id)).join(", ");
  return (
    <p className="chat-typing" role="status">
      <span aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {pick(lang, `${names} đang nhập…`, `${names} печатает…`)}
    </p>
  );
}

/** What stands in an empty conversation: Masha, who says hello when pressed. */
function Greeter({ canSend, lang, onGreet }) {
  return (
    <div className="chat-empty">
      {canSend ? (
        <button
          type="button"
          className="chat-greeter"
          aria-label={pick(
            lang,
            `Gửi lời chào: ${GREETING}`,
            `Поздороваться: ${GREETING}`,
          )}
          onClick={onGreet}
        >
          <span className="doll doll-idle">
            <b lang="ru">{GREETING}</b>
          </span>
        </button>
      ) : (
        <span className="doll doll-idle" aria-hidden="true" />
      )}
      <p>
        {pick(lang, "Chưa có tin nhắn nào.", "Сообщений пока нет.")}{" "}
        {canSend &&
          pick(
            lang,
            "Nhấn vào Masha để gửi lời chào!",
            "Нажмите на Машу, чтобы поздороваться!",
          )}
      </p>
    </div>
  );
}

/**
 * The messages of a conversation. It stays at the end while new ones arrive,
 * and otherwise keeps what is being read in its place. `target` is
 * `{ id, key }` of a message to go to.
 */
export function ChatLogView({
  person,
  view,
  target,
  pending,
  typing,
  actions,
  outbox,
  e2ee,
}) {
  const { user, lang } = useTrainer();
  const { log, error, loadOlder, loadNewer, loadLatest } = view;
  const { messages, hasMore, hasNewer, loaded } = log;
  const box = useRef(null);
  const place = useRef({ isAtEnd: true, id: null, offset: 0 });
  const [isAway, setAway] = useState(false);
  const [hasNews, setNews] = useState(false);
  const lastId = messages.at(-1)?.id;

  /** Notes what is at the top of the view, to put it back there later. */
  function remember() {
    const element = box.current;
    const { scrollHeight, scrollTop, clientHeight } = element;
    const isAtEnd = scrollHeight - scrollTop - clientHeight < AT_END_PX;
    const { top } = element.getBoundingClientRect();
    const row = [...element.querySelectorAll("[data-id]")].find(
      (other) => other.getBoundingClientRect().bottom > top,
    );
    place.current = {
      isAtEnd: isAtEnd && !hasNewer,
      id: row?.dataset.id,
      offset: row ? row.getBoundingClientRect().top - top : 0,
    };
    setAway(!place.current.isAtEnd);
    if (isAtEnd) setNews(false);
  }
  const rowOf = (id) =>
    box.current.querySelector(`[data-id="${CSS.escape(id)}"]`);
  const topOf = (row) =>
    row.getBoundingClientRect().top - box.current.getBoundingClientRect().top;

  useLayoutEffect(() => {
    const element = box.current;
    const { isAtEnd, id, offset } = place.current;
    if (isAtEnd) element.scrollTop = element.scrollHeight;
    else if (id && rowOf(id)) element.scrollTop += topOf(rowOf(id)) - offset;
  }, [messages, pending.length, typing.length]);

  // Writing something oneself brings the view back to the end.
  const waiting = useRef(0);
  useLayoutEffect(() => {
    const isMore = pending.length > waiting.current;
    waiting.current = pending.length;
    if (!isMore) return;
    place.current.isAtEnd = true;
    box.current.scrollTop = box.current.scrollHeight;
  }, [pending.length]);

  // The on-screen keyboard makes the log shorter; the end stays in view.
  useEffect(() => {
    const element = box.current;
    const observer = new ResizeObserver(() => {
      if (place.current.isAtEnd) element.scrollTop = element.scrollHeight;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const row = target && rowOf(target.id);
    if (!row) return;
    const { clientHeight } = box.current;
    const space = Math.max(0, clientHeight - row.offsetHeight) / 2;
    box.current.scrollTop += topOf(row) - space;
    remember();
  }, [target]);

  const known = useRef(lastId);
  useEffect(() => {
    const isNew = known.current && lastId > known.current;
    known.current = lastId;
    if (isNew && !place.current.isAtEnd && !hasNewer) setNews(true);
  }, [lastId, hasNewer]);

  const scrollRaf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(scrollRaf.current), []);

  function onScroll() {
    if (scrollRaf.current) return;
    scrollRaf.current = requestAnimationFrame(() => {
      scrollRaf.current = 0;
      if (!box.current) return;
      remember();
      const { scrollHeight, scrollTop, clientHeight } = box.current;
      if (hasMore && scrollTop < NEAR_PX) void loadOlder();
      if (hasNewer && scrollHeight - scrollTop - clientHeight < NEAR_PX)
        void loadNewer();
    });
  }
  async function toEnd() {
    if (hasNewer && !(await loadLatest())) return;
    place.current.isAtEnd = true;
    setNews(false);
    requestAnimationFrame(() =>
      box.current?.scrollTo({ top: box.current.scrollHeight }),
    );
  }

  const readers = readersByMessage(messages, person.conversation?.seen);
  const lastOwn = messages.findLast((m) => m.from === user.id && !m.event);
  const isUnseen =
    lastOwn &&
    lastOwn.id === lastId &&
    !lastOwn.unsent &&
    !lastOwn.call &&
    !readers.has(lastOwn.id);
  return (
    <div className="chat-log-area">
      <div
        className="chat-log"
        ref={box}
        role="log"
        tabIndex={0}
        aria-label={pick(
          lang,
          `Trò chuyện với ${titleOf(person)}`,
          `Переписка: ${titleOf(person)}`,
        )}
        onScroll={onScroll}
      >
        {hasMore && (
          <button type="button" className="secondary" onClick={loadOlder}>
            {pick(lang, "Xem tin cũ hơn", "Более ранние")}
          </button>
        )}
        {!loaded && !error && (
          <p className="chat-hint" role="status">
            {pick(lang, "Đang tải…", "Загрузка…")}
          </p>
        )}
        {loaded && !hasMore && !messages.length && !pending.length && (
          <Greeter
            canSend={person.canSend}
            lang={lang}
            onGreet={() => outbox.send(person.id, { text: GREETING })}
          />
        )}
        {messages.map((message, i) => {
          const previous = messages[i - 1];
          const isNewDay =
            !previous ||
            chatDay(previous.createdAt) !== chatDay(message.createdAt);
          return (
            <Fragment key={message.id}>
              {isNewDay && (
                <p className="chat-day">
                  <span>{dayLabel(message.createdAt, lang)}</span>
                </p>
              )}
              <ChatMessage
                message={message}
                person={person}
                me={user.id}
                lang={lang}
                isFirst={isNewDay || !isRun(previous, message)}
                isLast={!isRun(message, messages[i + 1])}
                isPinned={person.pins.includes(message.id)}
                isTarget={target?.id === message.id}
                actions={actions}
                decryptedText={
                  message.e2ee ? e2ee?.decryptMessage(message) : undefined
                }
              />
              {readers.has(message.id) && (
                <Readers
                  ids={readers.get(message.id)}
                  person={person}
                  lang={lang}
                />
              )}
            </Fragment>
          );
        })}
        {isUnseen && !pending.length && (
          <small className="chat-state">
            {pick(lang, "Đã gửi", "Отправлено")}
          </small>
        )}
        {pending.map((item) => (
          <Pending
            key={item.key}
            item={item}
            lang={lang}
            onRetry={() => outbox.retry(item)}
            onDiscard={() => outbox.discard(item)}
          />
        ))}
        {typing.length > 0 && !hasNewer && (
          <Typing ids={typing} person={person} lang={lang} />
        )}
      </div>
      {isAway && (
        <button
          type="button"
          className={`chat-to-end ${hasNews ? "has-news" : ""}`}
          aria-label={pick(lang, "Về tin mới nhất", "К последним сообщениям")}
          onClick={toEnd}
        >
          <ChatIcon name="down" />
          {hasNews && pick(lang, "Tin mới", "Новые")}
        </button>
      )}
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
