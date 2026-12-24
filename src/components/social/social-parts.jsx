"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { ChatAvatar } from "@/components/chat/chat-avatar";
import { ChatIcon } from "@/components/chat/chat-icon";
import { ChatMenu } from "@/components/chat/chat-menu";
import { agoText } from "@/lib/client/social-text";
import { formatDate } from "@/lib/client/constants";
import { pick } from "@/lib/shared/i18n";
import { socialPath } from "@/lib/shared/social";
import { useSocial } from "./social-provider";

/** A link to a place in the community, which opens without a new page. */
export function PlaceLink({ to, ...props }) {
  const { go } = useSocial();
  return (
    <a
      {...props}
      href={socialPath(to)}
      onClick={(e) => {
        // Another tab or window is up to the browser.
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        go(to);
      }}
    />
  );
}

/** The picture of a person. Their name stands next to it, with the link. */
export function Face({ id, online = false }) {
  const { personOf } = useSocial();
  return (
    <PlaceLink
      to={{ user: id }}
      className="social-face"
      tabIndex={-1}
      aria-hidden="true"
    >
      <ChatAvatar person={{ ...personOf(id), kind: "person", online }} />
    </PlaceLink>
  );
}

export function PersonName({ id }) {
  const { personOf } = useSocial();
  return (
    <PlaceLink to={{ user: id }} className="social-name">
      {personOf(id).username}
    </PlaceLink>
  );
}

export function Ago({ value, ...props }) {
  const { lang } = useTrainer();
  const { now } = useSocial();
  return (
    <time {...props} dateTime={value} title={formatDate(value, lang)}>
      {agoText(value, lang, now)}
    </time>
  );
}

export const mutualText = ({ mutual }, lang) =>
  mutual ? pick(lang, `${mutual} bạn chung`, `Общие друзья: ${mutual}`) : "";

/** One person in a list, with what can be done as `children`. */
export function PersonRow({ id, note, online, children }) {
  return (
    <li className="social-person">
      <Face id={id} online={online} />
      <span className="social-person-text">
        <PersonName id={id} />
        {note && <small>{note}</small>}
      </span>
      {children}
    </li>
  );
}

const confirmUnfriend = (name, lang) =>
  window.confirm(
    pick(
      lang,
      `Hủy kết bạn với ${name}? Hai người sẽ không xem được bài viết dành cho bạn bè của nhau nữa.`,
      `Удалить из друзей: ${name}? Вы не сможете видеть записи друг друга для друзей.`,
    ),
  );

/** Asking to be friends and answering that, as far as the two have come. */
export function FriendButtons({ id }) {
  const { lang } = useTrainer();
  const { relationTo, relate, personOf, home } = useSocial();
  const [busy, setBusy] = useState(false);
  const { username } = personOf(id);
  async function run(action, body) {
    setBusy(true);
    await relate(action, { id, ...body });
    setBusy(false);
  }
  const button = (action, icon, text, isMain = false) => (
    <button
      type="button"
      className={`social-button ${isMain ? "is-main" : ""}`}
      disabled={busy}
      aria-label={`${text}: ${username}`}
      onClick={() => run(action)}
    >
      <ChatIcon name={icon} />
      {text}
    </button>
  );
  const isFollowed = !home.me?.muted.includes(id);
  switch (relationTo(id)) {
    case "none":
      return button("befriend", "invite", pick(lang, "Kết bạn", "В друзья"));
    case "outgoing":
      return button(
        "unfriend",
        "close",
        pick(lang, "Hủy lời mời", "Отменить заявку"),
      );
    case "incoming":
      return (
        <>
          {button("befriend", "done", pick(lang, "Chấp nhận", "Принять"), true)}
          {button("unfriend", "close", pick(lang, "Từ chối", "Отклонить"))}
        </>
      );
    case "friend":
      return (
        <ChatMenu
          className="social-button"
          label={pick(lang, `Bạn bè: ${username}`, `Друзья: ${username}`)}
          content={
            <>
              <ChatIcon name="friends" />
              {pick(lang, "Bạn bè", "Друзья")}
              <ChatIcon name="caret" />
            </>
          }
          items={[
            {
              icon: isFollowed ? "eyeOff" : "eye",
              text: isFollowed
                ? pick(lang, "Bỏ theo dõi", "Не показывать записи")
                : pick(lang, "Theo dõi lại", "Показывать записи"),
              hint: isFollowed
                ? pick(
                    lang,
                    "Vẫn là bạn, chỉ ẩn bài trên bảng tin",
                    "Вы останетесь друзьями",
                  )
                : "",
              run: () => run("follow", { following: !isFollowed }),
            },
            {
              icon: "close",
              text: pick(lang, "Hủy kết bạn", "Удалить из друзей"),
              danger: true,
              run: () => confirmUnfriend(username, lang) && run("unfriend"),
            },
          ]}
        />
      );
    default:
      return null;
  }
}

/** Opens the chat with someone, where the chat allows that. */
export function MessageButton({ id, isMain = false, short = false }) {
  const { lang } = useTrainer();
  const { contactOf, openChat, personOf } = useSocial();
  if (!contactOf(id)) return null;
  const text = pick(lang, "Nhắn tin", "Написать");
  return (
    <button
      type="button"
      className={`social-button ${isMain ? "is-main" : ""} ${short ? "is-short" : ""}`}
      aria-label={`${text}: ${personOf(id).username}`}
      title={text}
      onClick={() => openChat(id)}
    >
      <ChatIcon name="chat" />
      {!short && text}
    </button>
  );
}

/** A box that says that there is nothing, or why it could not be shown. */
export function Notice({ icon, title, children }) {
  return (
    <div className="social-card social-notice">
      <ChatIcon name={icon} />
      <strong>{title}</strong>
      {children}
    </div>
  );
}
