"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { ChatDialog } from "@/components/chat/chat-dialog";
import { Picker } from "@/components/chat/chat-dialogs";
import { ChatIcon } from "@/components/chat/chat-icon";
import { ChatMenu, ChatPopoverButton } from "@/components/chat/chat-menu";
import { titleOf as groupName } from "@/lib/client/chat-names";
import { pick } from "@/lib/shared/i18n";
import { AUDIENCES, FEELINGS, MAX_COMPANIONS } from "@/lib/shared/social";
import { fold } from "@/lib/shared/text-match";
import { useSocial } from "./social-provider";

/**
 * Chooses who sees something: `value` is `{ audience, groupId }`. `only` are
 * the audiences to choose from; groups of the chat are offered `withGroups`.
 */
export function AudienceMenu({
  value,
  onChange,
  only = Object.keys(AUDIENCES),
  withGroups = false,
}) {
  const { lang } = useTrainer();
  const { people } = useChat();
  const groups = withGroups
    ? (people || []).filter(({ kind, canSend }) => kind === "group" && canSend)
    : [];
  const group = groups.find(({ id }) => id === value.groupId);
  const [icon, name] =
    value.audience === "group"
      ? ["chat", group ? groupName(group) : pick(lang, "Nhóm chat", "Группа")]
      : [
          AUDIENCES[value.audience].icon,
          pick(lang, ...AUDIENCES[value.audience].name),
        ];
  return (
    <ChatMenu
      className="social-audience-button"
      label={pick(lang, `Ai xem được: ${name}`, `Кто увидит: ${name}`)}
      content={
        <>
          <ChatIcon name={icon} />
          <span>{name}</span>
          <ChatIcon name="caret" />
        </>
      }
      items={[
        ...only.map((audience) => ({
          icon: AUDIENCES[audience].icon,
          text: pick(lang, ...AUDIENCES[audience].name),
          hint: pick(lang, ...AUDIENCES[audience].hint),
          checked: value.audience === audience,
          run: () => onChange({ audience, groupId: null }),
        })),
        ...groups.map((person) => ({
          icon: "chat",
          text: groupName(person),
          hint: pick(
            lang,
            `Nhóm chat · ${person.members.length} người`,
            `Группа чата · ${person.members.length}`,
          ),
          checked: value.groupId === person.id,
          run: () => onChange({ audience: "group", groupId: person.id }),
        })),
      ]}
    />
  );
}

export function FeelingButton({ value, onChange, className }) {
  const { lang } = useTrainer();
  return (
    <ChatPopoverButton
      icon="smile"
      className={className}
      label={pick(lang, "Cảm xúc, hoạt động", "Чувства и занятия")}
      panelClass="social-feelings"
    >
      {(close) =>
        Object.entries(FEELINGS).map(([id, [emoji, vi, ru]]) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === value}
            onClick={() => {
              close();
              onChange(id === value ? null : id);
            }}
          >
            <span aria-hidden="true">{emoji}</span> {pick(lang, vi, ru)}
          </button>
        ))
      }
    </ChatPopoverButton>
  );
}

/** Chooses the friends that a post is about. */
export function CompanionDialog({ value, onChange, onClose }) {
  const { lang } = useTrainer();
  const { home, personOf } = useSocial();
  const [chosen, setChosen] = useState(value);
  // Those who are named already may no longer be friends.
  const ids = [...new Set([...home.friends, ...value])];
  return (
    <ChatDialog
      title={pick(lang, "Gắn thẻ bạn bè", "Отметить друзей")}
      onClose={onClose}
      className="social-dialog"
    >
      {ids.length ? (
        <form
          className="chat-fields"
          onSubmit={(e) => {
            e.preventDefault();
            onChange(chosen);
            onClose();
          }}
        >
          <Picker
            people={ids.map((id) => ({
              roles: [],
              ...personOf(id),
              kind: "person",
            }))}
            chosen={chosen}
            onChoose={(next) => setChosen(next.slice(0, MAX_COMPANIONS))}
            label={pick(lang, "Bạn bè", "Друзья")}
          />
          <footer>
            <button className="chat-button is-main">
              {pick(lang, "Xong", "Готово")}
            </button>
          </footer>
        </form>
      ) : (
        <p className="social-hint">
          {pick(
            lang,
            "Bạn chưa có bạn bè nào trong Cộng đồng. Hãy kết bạn trước nhé.",
            "У вас пока нет друзей в сообществе. Сначала добавьте их.",
          )}
        </p>
      )}
    </ChatDialog>
  );
}

const MAX_ARTICLES = 40;

/** Chooses an article of the blog. */
export function ArticleDialog({ onChoose, onClose }) {
  const { lang } = useTrainer();
  const { articles } = useSocial();
  const [query, setQuery] = useState("");
  const wanted = fold(query);
  const found = articles
    .filter(({ title, level, categoryLabel }) =>
      fold(`${title} ${level} ${categoryLabel}`).includes(wanted),
    )
    .slice(0, MAX_ARTICLES);
  return (
    <ChatDialog
      title={pick(lang, "Chọn bài trên blog", "Статья из блога")}
      onClose={onClose}
      className="social-dialog"
    >
      <div className="chat-fields">
        <input
          type="search"
          value={query}
          maxLength={80}
          aria-label={pick(lang, "Tìm bài viết", "Поиск статьи")}
          placeholder={pick(lang, "Tìm bài viết…", "Поиск статьи…")}
          onChange={(e) => setQuery(e.target.value)}
        />
        <ul className="social-articles">
          {found.map((article) => (
            <li key={article.slug}>
              <button
                type="button"
                onClick={() => {
                  onChoose(article);
                  onClose();
                }}
              >
                <small>
                  {article.level} · {article.categoryLabel}
                </small>
                {article.title}
              </button>
            </li>
          ))}
          {!found.length && (
            <li className="social-hint">
              {pick(lang, "Không tìm thấy bài nào.", "Ничего не найдено.")}
            </li>
          )}
        </ul>
      </div>
    </ChatDialog>
  );
}
