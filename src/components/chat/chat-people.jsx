"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { askToNotify, mayNotify } from "@/lib/client/chat-alerts";
import { chatWhen } from "@/lib/client/chat-dates";
import {
  isMuted,
  isUnread,
  lastLine,
  lineOf,
  listOf,
  nameIn,
  titleOf,
} from "@/lib/client/chat-names";
import { excerptOf } from "@/lib/client/chat-text";
import { useMessageSearch } from "@/lib/client/use-message-search";
import { summaryOf } from "@/lib/shared/chat";
import { pick } from "@/lib/shared/i18n";
import { roleName } from "@/lib/shared/permissions";
import { ChatAvatar } from "./chat-avatar";
import { ChatGroupDialog, confirmClear } from "./chat-dialogs";
import { ChatIcon } from "./chat-icon";
import { ChatMenu } from "./chat-menu";

function ChatRow({ person }) {
  const { user, lang } = useTrainer();
  const { selected, setSelected, typingIn, change } = useChat();
  const { id, conversation } = person;
  const isGroup = person.kind === "group";
  const muted = isMuted(person);
  const typing = typingIn(id);
  const line = typing.length
    ? pick(
        lang,
        `${isGroup ? `${nameIn(person, typing[0])} ` : ""}đang nhập…`,
        `${isGroup ? `${nameIn(person, typing[0])} ` : ""}печатает…`,
      )
    : conversation
      ? lastLine(person, user.id, lang)
      : person.roles.map((r) => roleName(r, lang)).join(", ");
  return (
    <li className={isUnread(person) ? "is-unread" : ""}>
      <button
        className="chat-person"
        aria-current={id === selected ? "true" : undefined}
        onClick={() => setSelected(id)}
      >
        <ChatAvatar person={person} />
        <span className="chat-person-text">
          <strong>{titleOf(person)}</strong>
          <small className={typing.length ? "is-typing" : ""}>{line}</small>
        </span>
        {conversation && (
          <span className="chat-person-side">
            <time dateTime={conversation.updatedAt}>
              {chatWhen(conversation.updatedAt, lang)}
            </time>
            <span>
              {person.pinned && <ChatIcon name="pin" />}
              {muted && <ChatIcon name="bellOff" />}
              {isUnread(person) && (
                <b
                  className={`nav-badge ${muted ? "is-muted" : ""}`}
                  aria-label={pick(
                    lang,
                    `${conversation.unread} tin chưa đọc`,
                    `Непрочитанных: ${conversation.unread}`,
                  )}
                >
                  {conversation.unread > 99 ? "99+" : conversation.unread}
                </b>
              )}
            </span>
          </span>
        )}
      </button>
      {conversation && (
        <ChatMenu
          className="chat-round"
          label={pick(
            lang,
            `Tùy chọn cho ${titleOf(person)}`,
            `Действия: ${titleOf(person)}`,
          )}
          items={[
            isUnread(person)
              ? {
                  icon: "mail",
                  text: pick(lang, "Đánh dấu đã đọc", "Прочитано"),
                  run: () => change("read", { with: id }),
                }
              : {
                  icon: "mail",
                  text: pick(lang, "Đánh dấu chưa đọc", "Непрочитано"),
                  run: () => change("mark-unread", { with: id }),
                },
            {
              icon: "pin",
              text: person.pinned
                ? pick(lang, "Bỏ ghim", "Открепить")
                : pick(lang, "Ghim lên đầu", "Закрепить"),
              run: () =>
                change("pin-chat", { with: id, pinned: !person.pinned }),
            },
            {
              icon: muted ? "bell" : "bellOff",
              text: muted
                ? pick(lang, "Bật thông báo", "Включить уведомления")
                : pick(lang, "Tắt thông báo", "Выключить уведомления"),
              run: () => change("mute", { with: id, minutes: muted ? 0 : -1 }),
            },
            {
              icon: "archive",
              text: person.archived
                ? pick(lang, "Bỏ lưu trữ", "Вернуть из архива")
                : pick(lang, "Lưu trữ", "В архив"),
              run: () =>
                change("archive", { with: id, archived: !person.archived }),
            },
            {
              icon: "clear",
              text: pick(lang, "Xóa cuộc trò chuyện", "Удалить переписку"),
              danger: true,
              async run() {
                if (!confirmClear(person, lang)) return;
                if ((await change("clear", { with: id })) && selected === id)
                  setSelected(null);
              },
            },
          ]}
        />
      )}
    </li>
  );
}

/** Messages in any conversation that contain what is searched for. */
function FoundMessages({ query }) {
  const { user, lang } = useTrainer();
  const { people, setSelected } = useChat();
  const { found } = useMessageSearch(query);
  if (!found?.length) return null;
  return (
    <>
      <li className="chat-list-title">{pick(lang, "Tin nhắn", "Сообщения")}</li>
      {found.map(({ with: id, message }) => {
        const person = people.find((other) => other.id === id);
        if (!person) return null;
        return (
          <li key={message.id}>
            <button
              className="chat-person"
              onClick={() => setSelected(id, message.id)}
            >
              <ChatAvatar person={person} />
              <span className="chat-person-text">
                <strong>{titleOf(person)}</strong>
                <small>
                  {lineOf(
                    person,
                    {
                      ...summaryOf(message),
                      text: excerptOf(message.text, query),
                    },
                    user.id,
                    lang,
                  )}
                </small>
              </span>
              <span className="chat-person-side">
                <time dateTime={message.createdAt}>
                  {chatWhen(message.createdAt, lang)}
                </time>
              </span>
            </button>
          </li>
        );
      })}
    </>
  );
}

function Settings() {
  const { lang, notify } = useTrainer();
  const { invisible, alerts, changeAlerts, change } = useChat();
  const isNotifying = alerts.desktop && mayNotify();
  async function toggleDesktop() {
    if (isNotifying) return changeAlerts({ desktop: false });
    if (await askToNotify()) return changeAlerts({ desktop: true });
    notify(
      pick(
        lang,
        "Trình duyệt đang chặn thông báo của trang. Hãy cho phép trong cài đặt trình duyệt.",
        "Браузер блокирует уведомления сайта. Разрешите их в настройках браузера.",
      ),
    );
  }
  return (
    <ChatMenu
      className="chat-round"
      icon="settings"
      label={pick(lang, "Cài đặt nhắn tin", "Настройки сообщений")}
      items={[
        {
          icon: "eye",
          text: pick(
            lang,
            "Hiện khi tôi hoạt động",
            "Показывать, что я в сети",
          ),
          checked: !invisible,
          run: () => change("status", { invisible: !invisible }),
        },
        {
          icon: "listen",
          text: pick(lang, "Âm thanh báo tin", "Звук сообщений"),
          checked: alerts.sound,
          run: () => changeAlerts({ sound: !alerts.sound }),
        },
        {
          icon: "bell",
          text: pick(lang, "Thông báo trên màn hình", "Уведомления на экране"),
          checked: isNotifying,
          run: toggleDesktop,
        },
      ]}
    />
  );
}

/** All conversations. `actions` go to the end of the heading. */
export function ChatPeople({ actions }) {
  const { lang } = useTrainer();
  const { people, error, refresh, attachment } = useChat();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [isCreating, setCreating] = useState(false);
  const query = search.trim();
  const shown = listOf(people || [], { filter, query });
  const online = (people || []).filter(
    (p) => p.online && p.kind === "person",
  ).length;
  const hasArchive = people?.some((p) => p.archived);
  const filters = [
    ["all", pick(lang, "Tất cả", "Все")],
    ["unread", pick(lang, "Chưa đọc", "Новые")],
    ["groups", pick(lang, "Nhóm", "Группы")],
    (hasArchive || filter === "archived") && [
      "archived",
      pick(lang, "Lưu trữ", "Архив"),
    ],
  ].filter(Boolean);
  const empty = {
    all: pick(lang, "Chưa có ai để nhắn tin.", "Пока некому написать."),
    unread: pick(lang, "Không có tin chưa đọc.", "Непрочитанных нет."),
    groups: pick(lang, "Chưa có nhóm nào.", "Групп пока нет."),
    archived: pick(lang, "Kho lưu trữ đang trống.", "Архив пуст."),
  };
  const createText = pick(lang, "Tạo nhóm chat", "Новая группа");
  return (
    <div className="chat-people">
      <div className="chat-banner">
        <span className="chat-banner-icon">
          <ChatIcon name="chat" />
        </span>
        <div>
          <h1>{pick(lang, "Tin nhắn", "Сообщения")}</h1>
          <p>
            {online
              ? pick(lang, `${online} người đang online`, `В сети: ${online}`)
              : pick(lang, "Hỏi bài và trò chuyện", "Вопросы и общение")}
          </p>
        </div>
        {actions && <div className="chat-actions">{actions}</div>}
      </div>
      {attachment && (
        <p className="status-note">
          {pick(
            lang,
            "Chọn người bạn muốn hỏi về câu này.",
            "Выберите, кому задать вопрос.",
          )}
        </p>
      )}
      <div className="chat-search">
        <input
          type="search"
          value={search}
          maxLength={80}
          aria-label={pick(lang, "Tìm người và tin nhắn", "Поиск")}
          placeholder={pick(lang, "Tìm người, tin nhắn…", "Поиск…")}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          type="button"
          className="chat-round"
          aria-label={createText}
          title={createText}
          disabled={!people}
          onClick={() => setCreating(true)}
        >
          <ChatIcon name="invite" />
        </button>
        <Settings />
      </div>
      {!query && (
        <div className="chat-tabs" role="tablist">
          {filters.map(([key, text]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={key === filter}
              onClick={() => setFilter(key)}
            >
              {text}
            </button>
          ))}
        </div>
      )}
      {error && (
        <div className="error" role="alert">
          {error}{" "}
          <button className="secondary" onClick={refresh}>
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </div>
      )}
      {!people && !error && (
        <p className="chat-hint" role="status">
          {pick(lang, "Đang tải…", "Загрузка…")}
        </p>
      )}
      {people && !shown.length && (
        <p className="chat-hint">
          {query
            ? pick(lang, "Không tìm thấy ai.", "Никого не найдено.")
            : empty[filter]}
        </p>
      )}
      <ul>
        {shown.map((person) => (
          <ChatRow key={person.id} person={person} />
        ))}
        {people && query && <FoundMessages query={query} />}
      </ul>
      {isCreating && <ChatGroupDialog onClose={() => setCreating(false)} />}
    </div>
  );
}
