"use client";

import { useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { useCall } from "@/providers/call-provider";
import { chatWhen } from "@/lib/client/chat-dates";
import {
  decryptIdentityBackup,
  encryptIdentityBackup,
} from "@/lib/client/e2ee";
import { prepareFile, uploadFile } from "@/lib/client/chat-media";
import {
  activeText,
  isMuted,
  lineOf,
  nameIn,
  titleOf,
} from "@/lib/client/chat-names";
import { excerptOf, textParts } from "@/lib/client/chat-text";
import { useMessageSearch } from "@/lib/client/use-message-search";
import {
  CHAT_THEMES,
  DEFAULT_EMOJI,
  TTL_OPTIONS,
  summaryOf,
} from "@/lib/shared/chat";
import { pick } from "@/lib/shared/i18n";
import { roleName } from "@/lib/shared/permissions";
import { socialPath } from "@/lib/shared/social";
import { ChatAvatar } from "./chat-avatar";
import {
  ChatGroupDialog,
  ChatInviteDialog,
  ChatNameDialog,
  ChatNicknameDialog,
  confirmBlock,
  confirmClear,
  confirmLeave,
  confirmRemove,
} from "./chat-dialogs";
import { ChatEmoji } from "./chat-emoji";
import { ChatFileLink, ChatPictures } from "./chat-files";
import { ChatIcon } from "./chat-icon";
import { ChatMenu, ChatPopoverButton } from "./chat-menu";
import { ChatVoice } from "./chat-voice";

const THEME_NAMES = {
  default: ["Theo giao diện trang", "Как на сайте"],
  ocean: ["Đại dương", "Океан"],
  forest: ["Rừng xanh", "Лес"],
  violet: ["Tím", "Фиалка"],
  sunset: ["Hoàng hôn", "Закат"],
  candy: ["Kẹo ngọt", "Конфета"],
  night: ["Ban đêm", "Ночь"],
};
export const muteOptions = (lang) => [
  [15, pick(lang, "Trong 15 phút", "На 15 минут")],
  [60, pick(lang, "Trong 1 giờ", "На 1 час")],
  [480, pick(lang, "Trong 8 giờ", "На 8 часов")],
  [1440, pick(lang, "Trong 24 giờ", "На 24 часа")],
  [-1, pick(lang, "Đến khi tôi bật lại", "Пока не включу")],
];
const ttlName = (seconds, lang) =>
  ({
    0: pick(lang, "Tắt", "Выключено"),
    86400: pick(lang, "Sau 24 giờ", "Через 24 часа"),
    604800: pick(lang, "Sau 7 ngày", "Через 7 дней"),
  })[seconds];

/** Pinned messages, or ones with `query` in them; choosing one goes to it. */
function MessageList({ person, messages, query, onJump }) {
  const { user, lang } = useTrainer();
  return (
    <ul className="chat-found">
      {messages.map((message) => (
        <li key={message.id}>
          <button type="button" onClick={() => onJump(message.id)}>
            <span>
              {lineOf(
                person,
                {
                  ...summaryOf(message),
                  text: query ? excerptOf(message.text, query) : message.text,
                },
                user.id,
                lang,
              )}
            </span>
            <time dateTime={message.createdAt}>
              {chatWhen(message.createdAt, lang)}
            </time>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Search({ person, onJump }) {
  const { lang } = useTrainer();
  const [text, setText] = useState("");
  const { found, error } = useMessageSearch(text, person.id);
  return (
    <>
      <input
        type="search"
        value={text}
        maxLength={80}
        autoFocus
        aria-label={pick(lang, "Tìm trong cuộc trò chuyện", "Поиск в чате")}
        placeholder={pick(lang, "Tìm tin nhắn…", "Искать сообщения…")}
        onChange={(e) => setText(e.target.value)}
      />
      {error && <p className="chat-hint">{error}</p>}
      {found && !found.length && (
        <p className="chat-hint">
          {pick(lang, "Không tìm thấy tin nhắn nào.", "Ничего не найдено.")}
        </p>
      )}
      {found && (
        <MessageList
          person={person}
          messages={found.map(({ message }) => message)}
          query={text.trim()}
          onJump={onJump}
        />
      )}
    </>
  );
}

function Pins({ person, onJump }) {
  const { lang } = useTrainer();
  const { act } = useChat();
  const [messages, setMessages] = useState(null);
  const [error, setError] = useState("");
  const { id } = person;
  const pins = person.pins.join();
  useEffect(() => {
    let cancelled = false;
    act("pins", { with: id })
      .then((answer) => !cancelled && setMessages(answer.messages))
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [act, id, pins]);
  if (!messages)
    return (
      <p className="chat-hint">
        {error || pick(lang, "Đang tải…", "Загрузка…")}
      </p>
    );
  if (!messages.length)
    return (
      <p className="chat-hint">
        {pick(lang, "Chưa ghim tin nhắn nào.", "Закреплённых сообщений нет.")}
      </p>
    );
  return <MessageList person={person} messages={messages} onJump={onJump} />;
}

/** Links in a message, each once. */
const linksIn = (message) => [
  ...new Set(
    textParts(message.text)
      .filter((part) => part.type === "link")
      .map((part) => part.href),
  ),
];

function Media({ person }) {
  const { lang } = useTrainer();
  const { act } = useChat();
  const [kind, setKind] = useState("media");
  const [messages, setMessages] = useState(null);
  const [hasMore, setMore] = useState(false);
  const [error, setError] = useState("");
  const { id } = person;

  async function load(before) {
    try {
      const page = await act("media", { with: id, kind, before });
      setMessages((old) => [...(before ? old : []), ...page.messages]);
      setMore(page.hasMore);
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    let cancelled = false;
    setMessages(null);
    setError("");
    act("media", { with: id, kind })
      .then((page) => {
        if (cancelled) return;
        setMessages(page.messages);
        setMore(page.hasMore);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [act, id, kind]);

  const files = (messages || []).flatMap((message) => message.files || []);
  const pictures = files.filter((f) => ["image", "video"].includes(f.kind));
  const others = files.filter((f) => ["file", "audio"].includes(f.kind));
  const tabs = [
    ["media", pick(lang, "Ảnh, video", "Фото, видео")],
    ["files", pick(lang, "Tệp", "Файлы")],
    ["links", pick(lang, "Liên kết", "Ссылки")],
  ];
  return (
    <>
      <div className="chat-tabs" role="tablist">
        {tabs.map(([key, text]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={key === kind}
            onClick={() => setKind(key)}
          >
            {text}
          </button>
        ))}
      </div>
      {!messages && (
        <p className="chat-hint">
          {error || pick(lang, "Đang tải…", "Загрузка…")}
        </p>
      )}
      {messages && !messages.length && (
        <p className="chat-hint">{pick(lang, "Chưa có gì.", "Пока пусто.")}</p>
      )}
      {kind === "media" && pictures.length > 0 && (
        <ChatPictures files={pictures} className="is-gallery" />
      )}
      {kind === "files" &&
        others.map((file) =>
          file.kind === "audio" ? (
            <ChatVoice key={file.id} file={file} />
          ) : (
            <ChatFileLink key={file.id} file={file} />
          ),
        )}
      {kind === "links" && messages && (
        <ul className="chat-found">
          {messages.flatMap((message) =>
            linksIn(message).map((href) => (
              <li key={`${message.id}-${href}`}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                >
                  {href}
                </a>
              </li>
            )),
          )}
        </ul>
      )}
      {hasMore && (
        <button
          type="button"
          className="secondary"
          onClick={() => load(messages.at(-1).id)}
        >
          {pick(lang, "Xem thêm", "Показать ещё")}
        </button>
      )}
    </>
  );
}

/** One line of the panel: opens something, or shows a setting. */
function Row({ icon, text, value, danger, onClick }) {
  return (
    <button
      type="button"
      className={`chat-info-row ${danger ? "is-danger" : ""}`}
      onClick={onClick}
    >
      <ChatIcon name={icon} />
      <span>{text}</span>
      {value !== undefined && <small>{value}</small>}
    </button>
  );
}

function Themes({ person }) {
  const { lang } = useTrainer();
  const { change } = useChat();
  return (
    <fieldset className="chat-themes">
      <legend>{pick(lang, "Chủ đề", "Тема")}</legend>
      {CHAT_THEMES.map((theme) => (
        <button
          key={theme}
          type="button"
          data-chat-theme={theme}
          aria-pressed={person.theme === theme}
          aria-label={pick(lang, ...THEME_NAMES[theme])}
          title={pick(lang, ...THEME_NAMES[theme])}
          onClick={() => change("theme", { with: person.id, theme })}
        />
      ))}
    </fieldset>
  );
}

function Members({ group }) {
  const { user, lang } = useTrainer();
  const { people, change, setSelected } = useChat();
  const isAdmin = group.admins.includes(user.id);
  const canOpen = (id) => people.some((person) => person.id === id);
  return (
    <ul className="chat-members">
      {group.members.map((member) => {
        const isOwn = member.id === user.id;
        const isMemberAdmin = group.admins.includes(member.id);
        const items = [
          !isOwn &&
            canOpen(member.id) && {
              icon: "chat",
              text: pick(lang, "Nhắn tin riêng", "Написать лично"),
              run: () => setSelected(member.id),
            },
          isAdmin && {
            icon: "group",
            text: isMemberAdmin
              ? pick(lang, "Gỡ quyền quản trị viên", "Снять права админа")
              : pick(lang, "Chỉ định làm quản trị viên", "Сделать админом"),
            run: () =>
              change("group-admin", {
                with: group.id,
                member: member.id,
                admin: !isMemberAdmin,
              }),
          },
          isAdmin &&
            !isOwn && {
              icon: "leave",
              text: pick(lang, "Xóa khỏi nhóm", "Удалить из группы"),
              danger: true,
              run: () =>
                confirmRemove(group, member, lang) &&
                change("group-remove", { with: group.id, member: member.id }),
            },
        ].filter(Boolean);
        return (
          <li key={member.id}>
            <ChatAvatar person={{ ...member, kind: "person" }} />
            <span>
              <strong>
                {nameIn(group, member.id)}
                {isOwn && ` (${pick(lang, "bạn", "вы")})`}
              </strong>
              <small>
                {isMemberAdmin
                  ? pick(lang, "Quản trị viên nhóm", "Администратор группы")
                  : member.roles.map((r) => roleName(r, lang)).join(", ")}
              </small>
            </span>
            {items.length > 0 && (
              <ChatMenu
                className="chat-round"
                label={pick(
                  lang,
                  `Tùy chọn cho ${member.username}`,
                  `Действия: ${member.username}`,
                )}
                items={items}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function GroupPhoto({ group }) {
  const { lang, notify } = useTrainer();
  const { change } = useChat();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  async function save(file) {
    if (!file) return;
    setBusy(true);
    try {
      const { id: photo } = await uploadFile(await prepareFile(file), { lang });
      await change("group-photo", { with: group.id, photo });
    } catch (e) {
      notify(e.message);
    }
    setBusy(false);
  }
  return (
    <>
      <Row
        icon="image"
        text={pick(lang, "Đổi ảnh nhóm", "Фото группы")}
        value={busy ? pick(lang, "Đang tải…", "Загрузка…") : undefined}
        onClick={() => input.current.click()}
      />
      {group.photo && (
        <Row
          icon="clear"
          text={pick(lang, "Gỡ ảnh nhóm", "Удалить фото группы")}
          onClick={() => change("group-photo", { with: group.id, photo: null })}
        />
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          void save(e.target.files[0]);
          e.target.value = "";
        }}
      />
    </>
  );
}

/**
 * Everything about a conversation that is not a message. `view` is the part
 * of it that is open; `onView(null)` closes the panel.
 */
export function ChatInfo({ person, view, onView, onJump, e2ee }) {
  const { user, lang } = useTrainer();
  const { change, setSelected, visit } = useChat();
  const { enter, current } = useCall();
  const [dialog, setDialog] = useState(null);
  const [showFingerprint, setShowFingerprint] = useState(false);
  const panel = useRef(null);
  const { id } = person;
  const isGroup = person.kind === "group";
  const isAdmin = !isGroup || person.admins.includes(user.id);
  const muted = isMuted(person);
  const titles = {
    main: isGroup
      ? pick(lang, "Thông tin nhóm", "О группе")
      : pick(lang, "Thông tin", "Информация"),
    search: pick(lang, "Tìm trong cuộc trò chuyện", "Поиск в чате"),
    pins: pick(lang, "Tin nhắn đã ghim", "Закреплённые сообщения"),
    media: pick(lang, "Ảnh, tệp và liên kết", "Фото, файлы и ссылки"),
  };
  const jump = (messageId) => {
    onJump(messageId);
    const { offsetWidth, parentElement } = panel.current;
    // Where there is little room the panel covers the messages.
    if (offsetWidth === parentElement.clientWidth) onView(null);
  };
  const heading = (
    <div className="chat-info-head">
      <button
        type="button"
        className="chat-round"
        aria-label={
          view === "main"
            ? pick(lang, "Đóng thông tin", "Закрыть")
            : pick(lang, "Quay lại", "Назад")
        }
        onClick={() => onView(view === "main" ? null : "main")}
      >
        <ChatIcon name={view === "main" ? "close" : "previous"} />
      </button>
      <h3>{titles[view]}</h3>
    </div>
  );
  if (view !== "main")
    return (
      <aside ref={panel} className="chat-info" aria-label={titles[view]}>
        {heading}
        <div className="chat-info-body">
          {view === "search" && <Search person={person} onJump={jump} />}
          {view === "pins" && <Pins person={person} onJump={jump} />}
          {view === "media" && <Media person={person} />}
        </div>
      </aside>
    );
  return (
    <aside ref={panel} className="chat-info" aria-label={titles.main}>
      {heading}
      <div className="chat-info-body">
        <div className="chat-info-card">
          <ChatAvatar person={person} />
          <strong>{titleOf(person)}</strong>
          <small>
            {isGroup
              ? pick(
                  lang,
                  `${person.members.length} thành viên`,
                  `Участников: ${person.members.length}`,
                )
              : [
                  titleOf(person) !== person.username && `@${person.username}`,
                  person.roles.map((r) => roleName(r, lang)).join(", "),
                  activeText(person, lang),
                ]
                  .filter(Boolean)
                  .join(" · ")}
          </small>
          <div className="chat-info-quick">
            {person.canSend && (
              <>
                <button
                  type="button"
                  className="chat-round"
                  aria-label={pick(lang, "Gọi thoại", "Позвонить")}
                  title={pick(lang, "Gọi thoại", "Позвонить")}
                  disabled={!!current}
                  onClick={() => enter(person)}
                >
                  <ChatIcon name="phone" />
                </button>
                <button
                  type="button"
                  className="chat-round"
                  aria-label={pick(lang, "Gọi video", "Видеозвонок")}
                  title={pick(lang, "Gọi video", "Видеозвонок")}
                  disabled={!!current}
                  onClick={() => enter(person, { video: true })}
                >
                  <ChatIcon name="video" />
                </button>
              </>
            )}
            {muted ? (
              <button
                type="button"
                className="chat-round"
                aria-label={pick(lang, "Bật thông báo", "Включить уведомления")}
                title={pick(lang, "Bật thông báo", "Включить уведомления")}
                onClick={() => change("mute", { with: id, minutes: 0 })}
              >
                <ChatIcon name="bellOff" />
              </button>
            ) : (
              <ChatMenu
                icon="bell"
                className="chat-round"
                label={pick(lang, "Tắt thông báo", "Выключить уведомления")}
                items={muteOptions(lang).map(([minutes, text]) => ({
                  icon: "bellOff",
                  text,
                  run: () => change("mute", { with: id, minutes }),
                }))}
              />
            )}
            <button
              type="button"
              className="chat-round"
              aria-label={titles.search}
              title={titles.search}
              onClick={() => onView("search")}
            >
              <ChatIcon name="search" />
            </button>
          </div>
        </div>

        <Row
          icon={isGroup ? "feed" : "person"}
          text={
            isGroup
              ? pick(lang, "Bài viết của nhóm", "Записи группы")
              : pick(lang, "Xem trang cá nhân", "Открыть страницу")
          }
          onClick={() =>
            visit(socialPath({ [isGroup ? "group" : "user"]: id }))
          }
        />
        <Row
          icon="pin"
          text={titles.pins}
          value={person.pins.length}
          onClick={() => onView("pins")}
        />
        <Row icon="image" text={titles.media} onClick={() => onView("media")} />

        {isGroup && (
          <section>
            <h4>{pick(lang, "Thành viên", "Участники")}</h4>
            <Members group={person} />
            <Row
              icon="invite"
              text={pick(lang, "Thêm người", "Добавить участников")}
              onClick={() => setDialog("invite")}
            />
          </section>
        )}

        {person.canSend && (
          <section>
            <h4>{pick(lang, "Tùy chỉnh", "Оформление")}</h4>
            {isGroup && (
              <>
                <Row
                  icon="edit"
                  text={pick(lang, "Đổi tên nhóm", "Название группы")}
                  onClick={() => setDialog("name")}
                />
                <GroupPhoto group={person} />
              </>
            )}
            <Row
              icon="group"
              text={pick(lang, "Biệt danh", "Прозвища")}
              onClick={() => setDialog("nicknames")}
            />
            <div className="chat-info-row">
              <ChatIcon name="smile" />
              <span>{pick(lang, "Emoji gửi nhanh", "Быстрый эмодзи")}</span>
              <small className="is-emoji">
                {person.emoji || DEFAULT_EMOJI}
              </small>
              <ChatPopoverButton
                icon="edit"
                className="chat-round"
                label={pick(lang, "Đổi emoji gửi nhanh", "Сменить эмодзи")}
              >
                {(close) => (
                  <ChatEmoji
                    onEmoji={(emoji) => {
                      close();
                      void change("emoji", { with: id, emoji });
                    }}
                  />
                )}
              </ChatPopoverButton>
            </div>
            <Themes person={person} />
          </section>
        )}

        <section>
          <h4>{pick(lang, "Quyền riêng tư", "Конфиденциальность")}</h4>
          {!isGroup && person.canSend && e2ee && (
            <>
              <Row
                icon="lock"
                text={
                  person.secretChat
                    ? pick(
                        lang,
                        "Tắt mã hóa đầu cuối (Secret Chat)",
                        "Выключить сквозное шифрование",
                      )
                    : pick(
                        lang,
                        "Bật mã hóa đầu cuối (Secret Chat)",
                        "Включить сквозное шифрование",
                      )
                }
                value={person.secretChat ? "ON" : "OFF"}
                onClick={async () => {
                  const next = !person.secretChat;
                  if (next) await e2ee.syncKeys();
                  await change("secret-chat", { with: id, enabled: next });
                }}
              />
              {person.secretChat && e2ee.fingerprint && (
                <div className="chat-e2ee-card">
                  <button
                    type="button"
                    className="chat-e2ee-toggle"
                    onClick={() => setShowFingerprint((v) => !v)}
                  >
                    🔒{" "}
                    {showFingerprint
                      ? pick(lang, "Ẩn mã bảo mật", "Скрыть код безопасности")
                      : pick(
                          lang,
                          "Xem mã bảo mật (60 số)",
                          "Показать код безопасности",
                        )}
                  </button>
                  {showFingerprint && (
                    <div className="chat-e2ee-fp">
                      <code>{e2ee.fingerprint}</code>
                      <small>
                        {pick(
                          lang,
                          "Đối chiếu dãy số này với người kia để xác nhận không có bên thứ ba nghe lén.",
                          "Сравните эти цифры с собеседником для проверки подлинности ключа.",
                        )}
                      </small>
                    </div>
                  )}
                  <div className="chat-e2ee-backup-actions">
                    <button
                      type="button"
                      className="secondary"
                      onClick={async () => {
                        const pin = window.prompt(
                          pick(
                            lang,
                            "Đặt mã PIN (6–12 số) để sao lưu khóa E2EE mã hóa:",
                            "Придумайте ПИН (6–12 цифр) для резервной копии ключа:",
                          ),
                        );
                        if (!pin) return;
                        try {
                          await e2ee.syncKeys();
                          const backup = await encryptIdentityBackup(
                            user.id,
                            pin,
                          );
                          await change("e2ee-backup-save", { backup });
                        } catch (err) {
                          window.alert(err.message);
                        }
                      }}
                    >
                      {pick(lang, "Sao lưu PIN", "Бэкап ПИН")}
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={async () => {
                        const pin = window.prompt(
                          pick(
                            lang,
                            "Nhập mã PIN để khôi phục khóa E2EE:",
                            "Введите ПИН для восстановления ключа:",
                          ),
                        );
                        if (!pin) return;
                        try {
                          const res = await change("e2ee-backup-load", {});
                          await decryptIdentityBackup(
                            user.id,
                            res?.backup,
                            pin,
                          );
                          await e2ee.syncKeys();
                        } catch (err) {
                          window.alert(err.message);
                        }
                      }}
                    >
                      {pick(lang, "Khôi phục PIN", "Восстановить")}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
          {person.canSend && isAdmin && (
            <div className="chat-info-row">
              <ChatIcon name="timer" />
              <span>
                {pick(lang, "Tin nhắn tự xóa", "Автоудаление сообщений")}
              </span>
              <small>{ttlName(person.ttl, lang)}</small>
              <ChatMenu
                icon="edit"
                className="chat-round"
                label={pick(lang, "Đổi thời gian tự xóa", "Изменить срок")}
                items={TTL_OPTIONS.map((seconds) => ({
                  icon: "timer",
                  text: ttlName(seconds, lang),
                  checked: seconds === person.ttl,
                  run: () => change("ttl", { with: id, seconds }),
                }))}
              />
            </div>
          )}
          {!isGroup && person.canSend && (
            <Row
              icon="group"
              text={pick(
                lang,
                `Tạo nhóm với ${titleOf(person)}`,
                `Создать группу с участником ${titleOf(person)}`,
              )}
              onClick={() => setDialog("group")}
            />
          )}
          <Row
            icon="archive"
            text={
              person.archived
                ? pick(lang, "Bỏ lưu trữ", "Вернуть из архива")
                : pick(lang, "Lưu trữ", "В архив")
            }
            onClick={() =>
              change("archive", { with: id, archived: !person.archived })
            }
          />
          <Row
            icon="clear"
            text={pick(lang, "Xóa cuộc trò chuyện", "Удалить переписку")}
            danger
            onClick={async () => {
              if (!confirmClear(person, lang)) return;
              if (await change("clear", { with: id })) setSelected(null);
            }}
          />
          {!isGroup && (person.canSend || person.blocked) && (
            <Row
              icon="block"
              text={
                person.blocked
                  ? pick(lang, "Bỏ chặn", "Разблокировать")
                  : pick(lang, "Chặn", "Заблокировать")
              }
              danger={!person.blocked}
              onClick={() =>
                (person.blocked || confirmBlock(person, lang)) &&
                change("block", { with: id, blocked: !person.blocked })
              }
            />
          )}
          {isGroup && isAdmin && (
            <div className="chat-e2ee-card">
              <div className="chat-invite-head">
                <strong>
                  {pick(lang, "Liên kết mời vào nhóm", "Ссылка-приглашение")}
                </strong>
              </div>
              {person.inviteCode && (
                <code className="chat-invite-code">
                  {typeof window !== "undefined"
                    ? `${window.location.origin}/messages?invite=${person.inviteCode}`
                    : `?invite=${person.inviteCode}`}
                </code>
              )}
              <div className="chat-e2ee-backup-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={async () => {
                    const res = await change("group-invite", {
                      with: id,
                      mode: person.inviteCode ? "rotate" : "create",
                    });
                    if (res?.inviteCode && navigator.clipboard) {
                      await navigator.clipboard
                        .writeText(
                          `${window.location.origin}/messages?invite=${res.inviteCode}`,
                        )
                        .catch(() => {});
                    }
                  }}
                >
                  {person.inviteCode
                    ? pick(lang, "Đổi link mới", "Обновить")
                    : pick(lang, "Tạo link mời", "Создать ссылку")}
                </button>
                {person.inviteCode && (
                  <>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() =>
                        navigator.clipboard?.writeText(
                          `${window.location.origin}/messages?invite=${person.inviteCode}`,
                        )
                      }
                    >
                      {pick(lang, "Chép link", "Копировать")}
                    </button>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() =>
                        change("group-invite", { with: id, mode: "disable" })
                      }
                    >
                      {pick(lang, "Tắt link", "Отключить")}
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
          {isGroup && (
            <Row
              icon="leave"
              text={pick(lang, "Rời nhóm", "Покинуть группу")}
              danger
              onClick={async () => {
                if (!confirmLeave(person, lang)) return;
                const body = { with: id, member: user.id };
                if (await change("group-remove", body)) setSelected(null);
              }}
            />
          )}
        </section>
      </div>
      {dialog === "invite" && (
        <ChatInviteDialog group={person} onClose={() => setDialog(null)} />
      )}
      {dialog === "name" && (
        <ChatNameDialog group={person} onClose={() => setDialog(null)} />
      )}
      {dialog === "nicknames" && (
        <ChatNicknameDialog person={person} onClose={() => setDialog(null)} />
      )}
      {dialog === "group" && (
        <ChatGroupDialog withPerson={person} onClose={() => setDialog(null)} />
      )}
    </aside>
  );
}
