"use client";

import { memo, useEffect, useState } from "react";
import { useChat } from "@/providers/chat-provider";
import { formatDate } from "@/lib/client/constants";
import { chatTime } from "@/lib/client/chat-dates";
import { fileUrl } from "@/lib/client/chat-media";
import { reactionGroups } from "@/lib/client/chat-log";
import { nameIn } from "@/lib/client/chat-names";
import { isOnlyEmoji, textParts } from "@/lib/client/chat-text";
import {
  EDIT_MS,
  REACTIONS,
  callText,
  eventText,
  kindOf,
  messageText,
} from "@/lib/shared/chat";
import { exerciseTypeLabel, pick } from "@/lib/shared/i18n";
import { ChatAvatar } from "./chat-avatar";
import { ChatEmoji } from "./chat-emoji";
import { ChatFiles } from "./chat-files";
import { ChatIcon } from "./chat-icon";
import { ChatMenu, ChatPopoverButton } from "./chat-menu";
import { ChatPoll } from "./chat-poll";
import { ChatShared } from "./chat-shared";
import { ChatSticker } from "./chat-sticker";

function QuestionCard({ question: q, lang }) {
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

const previewCache = new Map();

function ChatLinkPreview({ text }) {
  const { act } = useChat();
  const match =
    typeof text === "string" ? text.match(/https?:\/\/[^\s<>()]+/i) : null;
  const rawUrl = match ? match[0].replace(/[.,!?;:]+$/, "") : "";
  const [preview, setPreview] = useState(() =>
    rawUrl && previewCache.has(rawUrl) ? previewCache.get(rawUrl) : null,
  );

  useEffect(() => {
    if (!rawUrl) return;
    if (previewCache.has(rawUrl)) {
      setPreview(previewCache.get(rawUrl));
      return;
    }
    let cancelled = false;
    act("link-preview", { url: rawUrl })
      .then((res) => {
        const data = res?.preview || null;
        previewCache.set(rawUrl, data);
        if (!cancelled) setPreview(data);
      })
      .catch(() => {
        previewCache.set(rawUrl, null);
      });
    return () => {
      cancelled = true;
    };
  }, [act, rawUrl]);

  if (!preview || (!preview.title && !preview.description)) return null;
  return (
    <a
      className="chat-link-preview"
      href={preview.url}
      target="_blank"
      rel="noopener noreferrer nofollow"
    >
      {preview.image && (
        <img src={preview.image} alt="" loading="lazy" decoding="async" />
      )}
      <span>
        <small>{preview.host}</small>
        {preview.title && <strong>{preview.title}</strong>}
        {preview.description && <small>{preview.description}</small>}
      </span>
    </a>
  );
}

/** Text with working links and visible mentions. */
export function ChatText({ text, names }) {
  return textParts(text, names).map(({ type, value, href }, i) =>
    type === "link" ? (
      <a key={i} href={href} target="_blank" rel="noopener noreferrer nofollow">
        {value}
      </a>
    ) : type === "mention" ? (
      <b key={i} className="chat-mention">
        {value}
      </b>
    ) : (
      value
    ),
  );
}

function PlaceCard({ place: { lat, lng }, lang }) {
  return (
    <a
      className="chat-file"
      href={`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`}
      target="_blank"
      rel="noopener noreferrer"
    >
      <ChatIcon name="place" />
      <span>
        <strong>{pick(lang, "Vị trí", "Геопозиция")}</strong>
        <small>
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </small>
      </span>
      <ChatIcon name="next" />
    </a>
  );
}

function CallCard({ call, me, isOwn, person, lang, onCall }) {
  const isActive = person.call?.id === call.id;
  const isInIt =
    isActive && person.call.peers.some(({ userId }) => userId === me);
  const isMissed = !isOwn && call.status === "missed";
  return (
    <div className={`chat-file is-call ${isMissed ? "is-missed" : ""}`}>
      <ChatIcon name={call.video ? "video" : "phone"} />
      <span>
        <strong>{callText(call, isOwn, lang)}</strong>
        {person.canSend && !isInIt && (
          <button type="button" onClick={() => onCall(call, isActive)}>
            {isActive
              ? pick(lang, "Tham gia", "Присоединиться")
              : pick(lang, "Gọi lại", "Перезвонить")}
          </button>
        )}
      </span>
    </div>
  );
}

/** The bubble of a message; some kinds are shown without one. */
function MessageBody({
  message,
  person,
  me,
  lang,
  onCall,
  onChange,
  decryptedText,
}) {
  const kind = kindOf(message);
  const { text, files } = message;
  if (kind === "unsent")
    return <p className="is-unsent">{messageText(message, { me, lang })}</p>;
  if (kind === "e2ee") {
    if (typeof decryptedText === "string") {
      return (
        <p className="is-e2ee-msg">
          <span className="e2ee-lock" aria-hidden="true">
            🔒
          </span>{" "}
          <ChatText text={decryptedText} />
        </p>
      );
    }
    return (
      <p className="is-unsent">
        {pick(
          lang,
          "🔒 Tin nhắn mã hóa đầu cuối (chưa giải mã được trên thiết bị này)",
          "🔒 Зашифрованное сообщение (нет ключа на этом устройстве)",
        )}
      </p>
    );
  }
  if (kind === "sticker") return <ChatSticker id={message.sticker} />;
  if (kind === "place") return <PlaceCard place={message.place} lang={lang} />;
  if (kind === "poll")
    return <ChatPoll person={person} message={message} onChange={onChange} />;
  if (kind === "call")
    return (
      <CallCard
        call={message.call}
        me={me}
        isOwn={message.from === me}
        person={person}
        lang={lang}
        onCall={onCall}
      />
    );
  const names = message.mentions && [
    "all",
    ...(person.members || []).map((member) => member.username.toLowerCase()),
  ];
  return (
    <>
      {message.question && (
        <QuestionCard question={message.question} lang={lang} />
      )}
      {message.shared && <ChatShared shared={message.shared} />}
      {files && <ChatFiles files={files} />}
      {text && (
        <>
          <p className={!files && isOnlyEmoji(text) ? "is-emoji" : ""}>
            <ChatText text={text} names={names} />
          </p>
          <ChatLinkPreview text={text} />
        </>
      )}
    </>
  );
}

function Quote({ message, person, me, lang, onJump }) {
  const { replyTo: quote, from } = message;
  const nameOf = (id) =>
    id === me ? pick(lang, "bạn", "вам") : nameIn(person, id);
  const by = from === me ? pick(lang, "Bạn", "Вы") : nameIn(person, from);
  const to =
    quote.from === from ? pick(lang, "chính mình", "себе") : nameOf(quote.from);
  return (
    <button
      type="button"
      className="chat-quote"
      onClick={() => onJump(quote.id)}
    >
      <small>{pick(lang, `${by} đã trả lời ${to}`, `${by} → ${to}`)}</small>
      <span>
        {quote.picture && <img src={fileUrl(quote.picture)} alt="" />}
        {messageText(quote, {
          me,
          lang,
          nameOf: (id) => nameIn(person, id),
        })}
      </span>
    </button>
  );
}

function Reactions({ message, person, me, lang, onReact }) {
  return (
    <div className="chat-reactions">
      {reactionGroups(message.reactions).map(([emoji, ids]) => {
        const isOwn = ids.includes(me);
        const names = ids
          .map((id) =>
            id === me ? pick(lang, "Bạn", "Вы") : nameIn(person, id),
          )
          .join(", ");
        return (
          <button
            key={emoji}
            type="button"
            aria-pressed={isOwn}
            aria-label={`${emoji} ${names}`}
            title={names}
            disabled={!person.canSend}
            onClick={() => onReact(message, isOwn ? null : emoji)}
          >
            {emoji}
            {ids.length > 1 && <b>{ids.length}</b>}
          </button>
        );
      })}
    </div>
  );
}

/** What can be done with a message, beside it. */
function MessageActions({ message, person, me, lang, isPinned, actions }) {
  const kind = kindOf(message);
  const isOwn = message.from === me;
  const isContent = !["unsent", "call"].includes(kind);
  const canAct = isContent && person.canSend;
  const canEdit =
    canAct &&
    isOwn &&
    message.text &&
    Date.now() - new Date(message.createdAt) < EDIT_MS;
  const own = message.reactions?.[me];
  const react = (emoji) => actions.react(message, emoji === own ? null : emoji);
  return (
    <div className="chat-tools">
      {canAct && (
        <>
          <ChatPopoverButton
            icon="smile"
            className="chat-round is-extra"
            tabIndex={-1}
            label={pick(lang, "Bày tỏ cảm xúc", "Реакция")}
          >
            {(close) => (
              <ChatEmoji
                onEmoji={(emoji) => {
                  close();
                  react(emoji);
                }}
              />
            )}
          </ChatPopoverButton>
          <button
            type="button"
            className="chat-round is-extra"
            tabIndex={-1}
            aria-label={pick(lang, "Trả lời", "Ответить")}
            title={pick(lang, "Trả lời", "Ответить")}
            onClick={() => actions.reply(message)}
          >
            <ChatIcon name="reply" />
          </button>
        </>
      )}
      <ChatMenu
        className="chat-round"
        label={pick(lang, "Tùy chọn tin nhắn", "Действия с сообщением")}
        header={
          canAct &&
          ((close) => (
            <div className="chat-quick">
              {REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  aria-pressed={emoji === own}
                  onClick={() => {
                    close();
                    react(emoji);
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          ))
        }
        items={[
          canAct && {
            icon: "reply",
            text: pick(lang, "Trả lời", "Ответить"),
            run: () => actions.reply(message),
          },
          canEdit && {
            icon: "edit",
            text: pick(lang, "Chỉnh sửa", "Изменить"),
            run: () => actions.edit(message),
          },
          isContent &&
            kind !== "poll" && {
              icon: "forward",
              text: pick(lang, "Chuyển tiếp", "Переслать"),
              run: () => actions.forward(message),
            },
          message.text && {
            icon: "copy",
            text: pick(lang, "Sao chép", "Копировать"),
            run: () => actions.copy(message),
          },
          canAct && {
            icon: "pin",
            text: isPinned
              ? pick(lang, "Bỏ ghim", "Открепить")
              : pick(lang, "Ghim", "Закрепить"),
            run: () => actions.pin(message, !isPinned),
          },
          isOwn &&
            isContent && {
              icon: "undo",
              text: pick(lang, "Thu hồi với mọi người", "Удалить у всех"),
              danger: true,
              run: () => actions.unsend(message),
            },
          {
            icon: "clear",
            text: pick(lang, "Gỡ ở phía tôi", "Удалить у меня"),
            danger: true,
            run: () => actions.hide(message),
          },
        ]}
      />
    </div>
  );
}

/** Something that happened, such as someone joining, on a line of its own. */
function ChatEvent({ message, person, me, lang }) {
  return (
    <p className="chat-event">
      {eventText(message.event, message.from, {
        me,
        lang,
        nameOf: (id) => nameIn(person, id),
      })}
    </p>
  );
}

const BARE = new Set(["sticker"]);

/**
 * One message. `isFirst` and `isLast` tell its place in a run of messages of
 * the same person; `actions` has to stay the same object between renders.
 */
export const ChatMessage = memo(function ChatMessage({
  message,
  person,
  me,
  lang,
  isFirst,
  isLast,
  isPinned,
  isTarget,
  actions,
  decryptedText,
}) {
  if (message.event)
    return <ChatEvent message={message} person={person} me={me} lang={lang} />;
  const kind = kindOf(message);
  const isOwn = message.from === me;
  const isGroup = person.kind === "group";
  const isBare =
    BARE.has(kind) ||
    (kind === "text" && !message.question && isOnlyEmoji(message.text)) ||
    ((kind === "image" || kind === "video") && !message.text);
  const sender =
    isGroup &&
    !isOwn &&
    (person.members.find(({ id }) => id === message.from) || {
      id: message.from,
      username: nameIn(person, message.from),
    });
  return (
    <div
      className={[
        "chat-row",
        isOwn && "own",
        isFirst && "is-first",
        isLast && "is-last",
        isTarget && "is-target",
      ]
        .filter(Boolean)
        .join(" ")}
      data-id={message.id}
    >
      {sender && (
        <span className="chat-row-face">
          {isLast && (
            <ChatAvatar person={{ ...sender, kind: "person", online: false }} />
          )}
        </span>
      )}
      <div className="chat-row-body">
        {sender && isFirst && !message.replyTo && (
          <small className="chat-sender">{nameIn(person, message.from)}</small>
        )}
        {message.forwarded && (
          <small className="chat-sender">
            <ChatIcon name="forward" />
            {pick(lang, "Đã chuyển tiếp", "Переслано")}
          </small>
        )}
        {message.replyTo && (
          <Quote
            message={message}
            person={person}
            me={me}
            lang={lang}
            onJump={actions.jump}
          />
        )}
        <article
          className={`chat-message ${isOwn ? "own" : ""} ${isBare ? "is-bare" : ""} is-${kind}`}
        >
          <MessageBody
            message={message}
            person={person}
            me={me}
            lang={lang}
            onCall={actions.call}
            onChange={actions.update}
            decryptedText={decryptedText}
          />
          <time
            dateTime={message.createdAt}
            title={formatDate(message.createdAt, lang)}
          >
            {isPinned && <ChatIcon name="pin" />}
            {message.expiresAt && <ChatIcon name="timer" />}
            {message.edited && `${pick(lang, "Đã sửa", "Изменено")} · `}
            {chatTime(message.createdAt, lang)}
          </time>
        </article>
        {message.reactions && Object.keys(message.reactions).length > 0 && (
          <Reactions
            message={message}
            person={person}
            me={me}
            lang={lang}
            onReact={actions.react}
          />
        )}
      </div>
      <MessageActions
        message={message}
        person={person}
        me={me}
        lang={lang}
        isPinned={isPinned}
        actions={actions}
      />
    </div>
  );
});
