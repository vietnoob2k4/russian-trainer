"use client";

import { useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { ChatDialog } from "@/components/chat/chat-dialog";
import { ChatIcon } from "@/components/chat/chat-icon";
import { reactionGroups } from "@/lib/client/chat-log";
import { pick } from "@/lib/shared/i18n";
import { LIKE, POST_REACTIONS } from "@/lib/shared/social";
import { FriendButtons, PersonRow, mutualText } from "./social-parts";
import { useSocial } from "./social-provider";

const OPEN_MS = 450;
const CLOSE_MS = 280;

const nameOf = (emoji, lang) => pick(lang, ...(POST_REACTIONS[emoji] || []));

/**
 * "Like", which a second press takes back. The other reactions appear when the
 * mouse rests on it, after a long press, and with the small button beside it,
 * which only the keyboard and screen readers come to.
 */
export function LikeButton({ own, onReact, className, plain = false }) {
  const { lang } = useTrainer();
  const [open, setOpen] = useState(false);
  const area = useRef(null);
  const timer = useRef(null);
  const isHeld = useRef(false);

  const later = (next, delay) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), delay);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const onPress = (e) => !area.current.contains(e.target) && setOpen(false);
    document.addEventListener("pointerdown", onPress);
    return () => document.removeEventListener("pointerdown", onPress);
  }, [open]);

  function choose(emoji) {
    clearTimeout(timer.current);
    setOpen(false);
    onReact(emoji === own ? null : emoji);
  }
  return (
    <div
      ref={area}
      className="social-like"
      onPointerEnter={(e) => e.pointerType === "mouse" && later(true, OPEN_MS)}
      onPointerLeave={(e) =>
        e.pointerType === "mouse" && later(false, CLOSE_MS)
      }
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.stopPropagation();
        setOpen(false);
      }}
      onBlur={(e) =>
        e.relatedTarget &&
        !e.currentTarget.contains(e.relatedTarget) &&
        setOpen(false)
      }
    >
      <button
        type="button"
        className={`${className} ${own ? "is-chosen" : ""}`}
        aria-pressed={!!own}
        onPointerDown={(e) => {
          isHeld.current = false;
          if (e.pointerType === "mouse") return;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => {
            isHeld.current = true;
            setOpen(true);
          }, OPEN_MS);
        }}
        onPointerUp={(e) =>
          e.pointerType !== "mouse" && clearTimeout(timer.current)
        }
        onPointerCancel={() => clearTimeout(timer.current)}
        onContextMenu={(e) => isHeld.current && e.preventDefault()}
        onClick={() => {
          if (isHeld.current) isHeld.current = false;
          else choose(own || LIKE);
        }}
      >
        {!plain &&
          (own ? (
            <span className="social-emoji" aria-hidden="true">
              {own}
            </span>
          ) : (
            <ChatIcon name="like" />
          ))}
        <span>{nameOf(own || LIKE, lang)}</span>
      </button>
      <button
        type="button"
        className="social-like-more"
        aria-expanded={open}
        aria-label={pick(lang, "Chọn cảm xúc khác", "Другая реакция")}
        onClick={() => setOpen(!open)}
      >
        <ChatIcon name="caret" />
      </button>
      {open && (
        <div
          className="social-like-picker"
          role="group"
          aria-label={pick(lang, "Bày tỏ cảm xúc", "Реакция")}
        >
          {Object.keys(POST_REACTIONS).map((emoji) => (
            <button
              key={emoji}
              type="button"
              aria-pressed={emoji === own}
              aria-label={nameOf(emoji, lang)}
              title={nameOf(emoji, lang)}
              onClick={() => choose(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Reactors({ groups, onClose }) {
  const { lang } = useTrainer();
  const { me, personOf } = useSocial();
  const [shown, setShown] = useState(null);
  const all = groups.flatMap(([emoji, ids]) => ids.map((id) => [id, emoji]));
  return (
    <ChatDialog
      title={pick(lang, "Cảm xúc", "Реакции")}
      onClose={onClose}
      className="social-dialog"
    >
      <div className="social-chips" role="group">
        {[[null, all], ...groups].map(([emoji, ids]) => (
          <button
            key={emoji || "all"}
            type="button"
            aria-pressed={emoji === shown}
            onClick={() => setShown(emoji)}
          >
            {emoji ? (
              <span role="img" aria-label={nameOf(emoji, lang)}>
                {emoji}
              </span>
            ) : (
              pick(lang, "Tất cả", "Все")
            )}{" "}
            {ids.length}
          </button>
        ))}
      </div>
      <ul className="social-people is-list">
        {all
          .filter(([, emoji]) => !shown || emoji === shown)
          .map(([id, emoji]) => (
            <PersonRow
              key={id}
              id={id}
              note={`${emoji} ${nameOf(emoji, lang)}${
                mutualText(personOf(id), lang) &&
                ` · ${mutualText(personOf(id), lang)}`
              }`}
            >
              {id !== me && <FriendButtons id={id} />}
            </PersonRow>
          ))}
      </ul>
    </ChatDialog>
  );
}

/** How many reacted and how; people with an account can see who. */
export function ReactionCount({ reactions, className = "" }) {
  const { lang } = useTrainer();
  const { me, personOf } = useSocial();
  const [open, setOpen] = useState(false);
  const groups = reactionGroups(reactions);
  const total = Object.keys(reactions).length;
  if (!total) return null;
  const faces = groups.slice(0, 3).map(([emoji]) => <i key={emoji}>{emoji}</i>);
  const label = pick(
    lang,
    `${total} người bày tỏ cảm xúc`,
    `Реакции: ${total}`,
  );
  if (!me)
    return (
      <span className={`social-reactions ${className}`} title={label}>
        <span aria-hidden="true">{faces}</span> {total}
      </span>
    );
  const names = Object.keys(reactions)
    .slice(0, 12)
    .map((id) => (id === me ? pick(lang, "Bạn", "Вы") : personOf(id).username))
    .join(", ");
  return (
    <>
      <button
        type="button"
        className={`social-reactions ${className}`}
        aria-label={label}
        title={names}
        onClick={() => setOpen(true)}
      >
        <span aria-hidden="true">{faces}</span> {total}
      </button>
      {open && <Reactors groups={groups} onClose={() => setOpen(false)} />}
    </>
  );
}
