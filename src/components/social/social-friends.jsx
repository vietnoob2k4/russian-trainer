"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { ChatIcon } from "@/components/chat/chat-icon";
import { pick } from "@/lib/shared/i18n";
import { roleName } from "@/lib/shared/permissions";
import { fold } from "@/lib/shared/text-match";
import {
  AdminSearchCard,
  AdminSearchToggleButton,
} from "@/components/admin/admin-list-chrome";
import {
  FriendButtons,
  MessageButton,
  Notice,
  PersonRow,
  mutualText,
} from "./social-parts";
import { useSocial } from "./social-provider";

/** What stands under a name: friends in common, or what the person does. */
export const noteOf = (person, lang) =>
  mutualText(person, lang) ||
  (person.roles || []).map((role) => roleName(role, lang)).join(", ");

/** People that the user could ask to be friends, the likeliest first. */
export const suggestionsOf = (home, relationTo) =>
  home.people
    .filter(({ id, joinedAt }) => joinedAt && relationTo(id) === "none")
    .sort(
      (a, b) =>
        b.mutual - a.mutual || new Date(b.joinedAt) - new Date(a.joinedAt),
    );

function Group({ title, ids, children }) {
  const { lang } = useTrainer();
  const { personOf } = useSocial();
  if (!ids.length) return null;
  return (
    <section className="social-card social-group">
      <h2>
        {title} <small>{ids.length}</small>
      </h2>
      <ul className="social-people">
        {ids.map((id) => (
          <PersonRow key={id} id={id} note={noteOf(personOf(id), lang)}>
            <span className="social-buttons">
              {children ? children(id) : <FriendButtons id={id} />}
            </span>
          </PersonRow>
        ))}
      </ul>
    </section>
  );
}

/** Requests, friends and people to meet. */
export function Friends() {
  const { lang } = useTrainer();
  const { home, relate, relationTo, personOf } = useSocial();
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState("");
  const wanted = fold(query);
  const only = (ids) =>
    ids.filter((id) => fold(personOf(id).username).includes(wanted));
  const byName = (a, b) =>
    personOf(a).username.localeCompare(personOf(b).username);
  const lists = {
    incoming: only(home.incoming),
    friends: only(home.friends).sort(byName),
    outgoing: only(home.outgoing),
    others: only(suggestionsOf(home, relationTo).map(({ id }) => id)),
    blocked: only(home.blocked),
  };
  return (
    <>
      <div className="social-card social-title">
        <h1>{pick(lang, "Bạn bè", "Друзья")}</h1>
        <AdminSearchToggleButton
          open={showSearch}
          onToggle={() => setShowSearch((v) => !v)}
          activeCount={query.trim() ? 1 : 0}
          lang={lang}
        />
      </div>
      <AdminSearchCard
        open={showSearch}
        lang={lang}
        onReset={() => setQuery("")}
      >
        <label className="admin-horiz-field">
          <span>{pick(lang, "Tên", "Имя")}</span>
          <input
            type="search"
            value={query}
            maxLength={40}
            placeholder={pick(lang, "Tìm người…", "Поиск людей…")}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </AdminSearchCard>
      <Group
        title={pick(lang, "Lời mời kết bạn", "Заявки в друзья")}
        ids={lists.incoming}
      />
      <Group
        title={pick(lang, "Bạn bè của bạn", "Ваши друзья")}
        ids={lists.friends}
      >
        {(id) => (
          <>
            <MessageButton id={id} />
            <FriendButtons id={id} />
          </>
        )}
      </Group>
      <Group
        title={pick(lang, "Lời mời đã gửi", "Отправленные заявки")}
        ids={lists.outgoing}
      />
      <Group
        title={pick(lang, "Những người bạn có thể biết", "Возможно, знакомы")}
        ids={lists.others}
      />
      <Group
        title={pick(lang, "Đã chặn", "Заблокированные")}
        ids={lists.blocked}
      >
        {(id) => (
          <button
            type="button"
            className="social-button"
            onClick={() => relate("block", { id, blocked: false })}
          >
            <ChatIcon name="undo" />
            {pick(lang, "Bỏ chặn", "Разблокировать")}
          </button>
        )}
      </Group>
      {!Object.values(lists).some((ids) => ids.length) && (
        <Notice
          icon="friends"
          title={
            wanted
              ? pick(lang, "Không tìm thấy ai", "Никого не найдено")
              : pick(lang, "Chưa có ai khác ở đây", "Здесь пока никого нет")
          }
        >
          {!wanted && (
            <p>
              {pick(
                lang,
                "Mọi người sẽ hiện ở đây sau khi mở Cộng đồng lần đầu.",
                "Люди появятся здесь, когда впервые откроют сообщество.",
              )}
            </p>
          )}
        </Notice>
      )}
    </>
  );
}
