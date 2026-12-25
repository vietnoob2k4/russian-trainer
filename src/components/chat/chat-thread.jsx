"use client";

import "@/styles/chat-thread.css";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { useCall } from "@/providers/call-provider";
import { activeText, titleOf } from "@/lib/client/chat-names";
import { useChatLog } from "@/lib/client/use-chat-log";
import { useE2ee } from "@/lib/client/use-e2ee";
import { pick } from "@/lib/shared/i18n";
import { roleName } from "@/lib/shared/permissions";
import { ChatAvatar } from "./chat-avatar";
import { ChatComposer } from "./chat-composer";
import { ChatForwardDialog } from "./chat-dialogs";
import { ChatIcon } from "./chat-icon";
import { ChatInfo } from "./chat-info";
import { ChatLogView } from "./chat-log-view";

const ACTIONS =
  "reply edit forward copy pin unsend hide react jump call update".split(" ");

function HeadingButton({ icon, label, onClick, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      {...props}
    >
      <ChatIcon name={icon} />
    </button>
  );
}

/** Why nothing can be written here, and what helps. */
function ReadOnly({ person }) {
  const { lang } = useTrainer();
  const { change } = useChat();
  if (person.blocked)
    return (
      <p className="status-note">
        {pick(
          lang,
          "Bạn đã chặn người này.",
          "Вы заблокировали этого человека.",
        )}{" "}
        <button
          type="button"
          onClick={() => change("block", { with: person.id, blocked: false })}
        >
          {pick(lang, "Bỏ chặn", "Разблокировать")}
        </button>
      </p>
    );
  return (
    <p className="status-note">
      {person.kind === "group"
        ? pick(
            lang,
            "Nhóm cần có ít nhất một giáo viên hoặc người quản lý để nhắn tin.",
            "Чтобы писать, в группе нужен преподаватель или администратор.",
          )
        : pick(
            lang,
            "Hiện không thể nhắn tin cho tài khoản này.",
            "Сейчас этому аккаунту нельзя написать.",
          )}
    </p>
  );
}

/** One conversation. `actions` go to the end of the heading. */
export function ChatThread({ person, onBack, actions: extra }) {
  const { lang, notify } = useTrainer();
  const {
    change,
    markRead,
    setActive,
    visible,
    target,
    setTarget,
    outbox,
    typingIn,
  } = useChat();
  const { enter, current } = useCall();
  const { id, call } = person;
  const isGroup = person.kind === "group";
  const view = useChatLog(id);
  const e2ee = useE2ee(person);
  // `{ type, message }` while answering or correcting a message.
  const [mode, setMode] = useState(null);
  const [forwarded, setForwarded] = useState(null);
  const [goal, setGoal] = useState(null);
  // The open part of the side panel, or null.
  const [info, setInfo] = useState(null);

  useEffect(() => {
    setActive(id);
    return () => setActive(null);
  }, [id, setActive]);

  const unread = person.conversation?.unread || 0;
  useEffect(() => {
    if (unread && visible) markRead(id);
  }, [id, unread, visible, markRead]);

  /** Asks for a change of one message and shows how it is afterwards. */
  async function changeMessage(action, message, body) {
    const answer = await change(action, { with: id, id: message.id, ...body });
    if (answer?.message) view.update(answer.message);
    return answer;
  }
  async function jump(messageId) {
    const isShown =
      view.log.messages.some((m) => m.id === messageId) ||
      (await view.loadAround(messageId));
    if (isShown) setGoal({ id: messageId });
    if (isShown === false)
      notify(
        pick(lang, "Tin nhắn này không còn nữa.", "Этого сообщения уже нет."),
      );
  }
  const handlers = {
    reply: (message) => setMode({ type: "reply", message }),
    edit: (message) => setMode({ type: "edit", message }),
    forward: setForwarded,
    async copy({ text }) {
      try {
        await navigator.clipboard.writeText(text);
        notify(pick(lang, "Đã sao chép.", "Скопировано."));
      } catch {
        notify(pick(lang, "Không sao chép được.", "Не удалось скопировать."));
      }
    },
    pin: (message, pinned) => changeMessage("pin", message, { pinned }),
    unsend(message) {
      const isSure = window.confirm(
        pick(
          lang,
          "Thu hồi tin nhắn này với mọi người?",
          "Удалить это сообщение у всех?",
        ),
      );
      if (isSure) void changeMessage("unsend", message);
    },
    async hide(message) {
      if (await changeMessage("hide", message)) view.remove(message.id);
    },
    react: (message, emoji) => changeMessage("react", message, { emoji }),
    jump,
    call: ({ video, id: callId }, isActive) =>
      enter(person, { video, id: isActive ? callId : undefined }),
    update: view.update,
  };
  // The handlers are new with every render. Messages get one object that
  // stays the same and calls the latest ones, so they need not render again.
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });
  const actions = useMemo(
    () =>
      Object.fromEntries(
        ACTIONS.map((name) => [
          name,
          (...values) => latest.current[name](...values),
        ]),
      ),
    [],
  );

  // A message chosen in the list or in a notification.
  const goThere = useEffectEvent((messageId) => {
    setTarget(null);
    void jump(messageId);
  });
  const wanted = target?.with === id && view.log.loaded ? target.id : null;
  useEffect(() => {
    if (wanted) goThere(wanted);
  }, [wanted]);

  const status = isGroup
    ? pick(
        lang,
        `${person.members.length} thành viên`,
        `Участников: ${person.members.length}`,
      )
    : [
        person.roles.map((r) => roleName(r, lang)).join(", "),
        activeText(person, lang),
      ]
        .filter(Boolean)
        .join(" · ");
  const infoText = pick(lang, "Thông tin cuộc trò chuyện", "О чате");
  const isElsewhere = call && call.id !== current?.id;
  return (
    <div className="chat-thread">
      <div className="chat-main" data-chat-theme={person.theme}>
        <div className="chat-heading">
          <button
            type="button"
            className="chat-back"
            aria-label={pick(lang, "Về danh sách", "К списку")}
            onClick={onBack}
          >
            ←
          </button>
          <ChatAvatar person={person} />
          <div className="chat-heading-text">
            <h2>
              <button
                type="button"
                title={infoText}
                onClick={() => setInfo(info ? null : "main")}
              >
                {titleOf(person)}
              </button>
            </h2>
            <p>{status}</p>
          </div>
          <div className="chat-actions">
            {person.canSend && (
              <>
                <HeadingButton
                  icon="phone"
                  label={pick(lang, "Gọi thoại", "Позвонить")}
                  disabled={!!current}
                  onClick={() => enter(person, { id: call?.id })}
                />
                <HeadingButton
                  icon="video"
                  label={pick(lang, "Gọi video", "Видеозвонок")}
                  disabled={!!current}
                  onClick={() => enter(person, { video: true, id: call?.id })}
                />
              </>
            )}
            <HeadingButton
              icon="info"
              className="chat-info-button"
              label={infoText}
              aria-expanded={!!info}
              onClick={() => setInfo(info ? null : "main")}
            />
            {extra}
          </div>
        </div>
        {isElsewhere && person.canSend && (
          <div className="chat-bar is-call">
            <ChatIcon name={call.video ? "video" : "phone"} />
            <span>
              {pick(lang, "Đang có cuộc gọi", "Идёт звонок")} ·{" "}
              {call.peers.length}
            </span>
            <button
              type="button"
              onClick={() => enter(person, { video: call.video, id: call.id })}
            >
              {pick(lang, "Tham gia", "Присоединиться")}
            </button>
          </div>
        )}
        {person.pins.length > 0 && (
          <button
            type="button"
            className="chat-bar"
            onClick={() => setInfo("pins")}
          >
            <ChatIcon name="pin" />
            <span>
              {pick(
                lang,
                `${person.pins.length} tin nhắn đã ghim`,
                `Закреплено: ${person.pins.length}`,
              )}
            </span>
          </button>
        )}
        {person.secretChat && (
          <div className="chat-bar is-e2ee">
            <span>
              🔒{" "}
              {e2ee.ready
                ? pick(
                    lang,
                    "Mã hóa đầu cuối đang bật — chỉ hai thiết bị này đọc được.",
                    "Сквозное шифрование включено — читают только эти устройства.",
                  )
                : e2ee.waitingForPeer
                  ? pick(
                      lang,
                      "Đang chờ thiết bị kia mở cuộc trò chuyện để trao đổi khóa…",
                      "Ожидание ключа собеседника…",
                    )
                  : pick(
                      lang,
                      "Đang thiết lập khóa mã hóa đầu cuối…",
                      "Настройка сквозного шифрования…",
                    )}
            </span>
            {e2ee.fingerprint && (
              <button type="button" onClick={() => setInfo("main")}>
                {pick(lang, "Mã bảo mật", "Ключ")}
              </button>
            )}
          </div>
        )}
        <ChatLogView
          person={person}
          view={view}
          target={goal}
          pending={outbox.items.filter((item) => item.with === id)}
          typing={typingIn(id)}
          actions={actions}
          outbox={outbox}
          e2ee={e2ee}
        />
        {person.canSend ? (
          <ChatComposer
            person={person}
            mode={mode}
            onMode={setMode}
            onSend={async (content, files) => {
              const plainOnly =
                content.text &&
                !files?.length &&
                !content.sticker &&
                !content.poll &&
                !content.place &&
                !content.question &&
                !content.shared;
              if (person.secretChat && e2ee.ready && plainOnly) {
                const sealed = await e2ee.encrypt(content.text);
                if (sealed) {
                  const { text: _drop, ...rest } = content;
                  outbox.send(id, { ...rest, e2ee: sealed }, files);
                  return;
                }
              }
              outbox.send(id, content, files);
            }}
            onEdit={(message, text) =>
              text.trim() !== message.text &&
              changeMessage("edit", message, { text })
            }
          />
        ) : (
          <ReadOnly person={person} />
        )}
      </div>
      {info && (
        <ChatInfo
          person={person}
          view={info}
          onView={setInfo}
          onJump={jump}
          e2ee={e2ee}
        />
      )}
      {forwarded && (
        <ChatForwardDialog
          person={person}
          message={forwarded}
          onClose={() => setForwarded(null)}
        />
      )}
    </div>
  );
}
