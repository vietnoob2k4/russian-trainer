"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { ChatAvatar } from "@/components/chat/chat-avatar";
import { ChatIcon } from "@/components/chat/chat-icon";
import { activeText, listOf, titleOf } from "@/lib/client/chat-names";
import { pick } from "@/lib/shared/i18n";
import { noteOf, suggestionsOf } from "./social-friends";
import { FriendButtons, PersonRow, PlaceLink } from "./social-parts";
import { useSocial } from "./social-provider";

const MAX_REQUESTS = 3;
const MAX_SUGGESTIONS = 4;
const MAX_CONTACTS = 14;

function Search() {
  const { lang } = useTrainer();
  const { place, go } = useSocial();
  const [query, setQuery] = useState(place.find || "");
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (query.trim()) go({ find: query.trim() });
      }}
    >
      <ChatIcon name="search" />
      <input
        type="search"
        value={query}
        maxLength={80}
        aria-label={pick(lang, "Tìm trong Cộng đồng", "Поиск в сообществе")}
        placeholder={pick(lang, "Tìm bài, người…", "Записи, люди…")}
        onChange={(e) => setQuery(e.target.value)}
      />
    </form>
  );
}

/** Where the user can go: beside the feed, or above it on small screens. */
export function SocialMenu() {
  const { lang, user } = useTrainer();
  const { people } = useChat();
  const { me, home, place, personOf } = useSocial();
  const isAt = (to) =>
    ["user", "group", "tag", "find", "view", "post"].every(
      (key) => place[key] === to[key],
    );
  const link = (to, icon, text, count) => (
    <li key={text}>
      <PlaceLink to={to} aria-current={isAt(to) ? "page" : undefined}>
        {icon}
        <span>{text}</span>
        {count > 0 && <b className="nav-badge">{count}</b>}
      </PlaceLink>
    </li>
  );
  const icon = (name) => <ChatIcon name={name} />;
  const groups = listOf(people || [], { filter: "groups" });
  return (
    <nav
      className="social-menu"
      aria-label={pick(lang, "Cộng đồng", "Сообщество")}
    >
      <Search key={place.find} />
      <div className="social-menu-lists">
        <ul>
          {user &&
            link(
              { user: me },
              <ChatAvatar person={{ ...personOf(me), kind: "person" }} />,
              pick(lang, "Trang của tôi", "Моя страница"),
            )}
          {link({}, icon("home"), pick(lang, "Bảng tin", "Лента"))}
          {user && (
            <>
              {link(
                { view: "friends" },
                icon("friends"),
                pick(lang, "Bạn bè", "Друзья"),
                home.incoming.length,
              )}
              {link(
                { view: "saved" },
                icon("save"),
                pick(lang, "Đã lưu", "Сохранённое"),
              )}
              {home.me?.moderator &&
                link(
                  { view: "reports" },
                  icon("flag"),
                  pick(lang, "Báo cáo", "Жалобы"),
                  home.reports,
                )}
            </>
          )}
        </ul>
        {groups.length > 0 && (
          <>
            <h2>{pick(lang, "Nhóm chat của bạn", "Ваши группы")}</h2>
            <ul>
              {groups.map((group) =>
                link(
                  { group: group.id },
                  <ChatAvatar person={{ ...group, online: false }} />,
                  titleOf(group),
                ),
              )}
            </ul>
          </>
        )}
      </div>
    </nav>
  );
}

function Box({ title, more, children }) {
  return (
    <section className="social-card social-box">
      <h2>
        {title}
        {more}
      </h2>
      {children}
    </section>
  );
}

/** People to answer, to meet and to write to. */
export function SocialSide() {
  const { lang } = useTrainer();
  const { people, setPanel } = useChat();
  const { home, place, personOf, relationTo, openChat } = useSocial();
  // Their page shows all of them.
  const isAtFriends = place.view === "friends";
  const requests = isAtFriends ? [] : home.incoming.slice(0, MAX_REQUESTS);
  const suggested = isAtFriends
    ? []
    : suggestionsOf(home, relationTo).slice(0, MAX_SUGGESTIONS);
  const contacts = listOf(people || [])
    .filter(({ kind, canSend }) => kind === "person" && canSend)
    .sort((a, b) => Number(b.online) - Number(a.online))
    .slice(0, MAX_CONTACTS);
  const all = (
    <PlaceLink to={{ view: "friends" }}>
      {pick(lang, "Xem tất cả", "Все")}
    </PlaceLink>
  );
  return (
    <aside
      className="social-side"
      aria-label={pick(lang, "Mọi người và chủ đề", "Люди и темы")}
    >
      {requests.length > 0 && (
        <Box
          title={pick(lang, "Lời mời kết bạn", "Заявки в друзья")}
          more={home.incoming.length > MAX_REQUESTS && all}
        >
          <ul className="social-people is-narrow">
            {requests.map((id) => (
              <PersonRow key={id} id={id} note={noteOf(personOf(id), lang)}>
                <span className="social-buttons">
                  <FriendButtons id={id} />
                </span>
              </PersonRow>
            ))}
          </ul>
        </Box>
      )}
      {contacts.length > 0 && (
        <Box
          title={pick(lang, "Người liên hệ", "Контакты")}
          more={
            <button
              type="button"
              className="chat-round"
              aria-label={pick(lang, "Mở khung chat", "Открыть чат")}
              title={pick(lang, "Mở khung chat", "Открыть чат")}
              onClick={() => setPanel("chat")}
            >
              <ChatIcon name="chat" />
            </button>
          }
        >
          <ul className="social-contacts">
            {contacts.map((person) => {
              const unread = person.conversation?.unread || 0;
              return (
                <li key={person.id}>
                  <button type="button" onClick={() => openChat(person.id)}>
                    <ChatAvatar person={person} />
                    <span>
                      {titleOf(person)}
                      <small>{activeText(person, lang)}</small>
                    </span>
                    {unread > 0 && <b className="nav-badge">{unread}</b>}
                  </button>
                </li>
              );
            })}
          </ul>
        </Box>
      )}
      {suggested.length > 0 && (
        <Box
          title={pick(lang, "Có thể bạn biết", "Возможно, знакомы")}
          more={all}
        >
          <ul className="social-people is-narrow">
            {suggested.map(({ id }) => (
              <PersonRow key={id} id={id} note={noteOf(personOf(id), lang)}>
                <span className="social-buttons">
                  <FriendButtons id={id} />
                </span>
              </PersonRow>
            ))}
          </ul>
        </Box>
      )}
      {home.tags.length > 0 && (
        <Box title={pick(lang, "Đang được nhắc đến", "Популярные теги")}>
          <ul className="social-tag-list">
            {home.tags.map(({ tag, count }) => (
              <li key={tag}>
                <PlaceLink to={{ tag }}>#{tag}</PlaceLink>
                <small>{pick(lang, `${count} bài`, `Записи: ${count}`)}</small>
              </li>
            ))}
          </ul>
        </Box>
      )}
    </aside>
  );
}
