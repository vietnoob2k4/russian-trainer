"use client";

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { deviceError, prepareFile } from "@/lib/client/chat-media";
import { nameIn } from "@/lib/client/chat-names";
import { mentionQuery } from "@/lib/client/chat-text";
import { useRecorder } from "@/lib/client/use-recorder";
import {
  DEFAULT_EMOJI,
  MAX_FILES,
  MAX_TEXT,
  durationText,
  messageText,
} from "@/lib/shared/chat";
import { pick } from "@/lib/shared/i18n";
import { fold } from "@/lib/shared/text-match";
import { ChatAvatar } from "./chat-avatar";
import { ChatEmoji } from "./chat-emoji";
import { ChatIcon } from "./chat-icon";
import { ChatMenu, ChatPopoverButton } from "./chat-menu";
import { ChatPollDialog } from "./chat-poll";
import { ChatWave } from "./chat-voice";

const TYPING_EVERY_MS = 3000;
const MAX_HEIGHT = 140;
const MAX_MENTIONS = 6;

/** What is above the text field: an answer, a correction or a question. */
function Banner({ title, text, label, onClose }) {
  return (
    <div className="chat-attachment">
      <span>
        <strong>{title}</strong> {text}
      </span>
      <button
        type="button"
        className="chat-round"
        aria-label={label}
        onClick={onClose}
      >
        <ChatIcon name="close" />
      </button>
    </div>
  );
}

function VoiceForm({ recording, onCancel, onSend }) {
  const { lang } = useTrainer();
  const peaks = recording.levels
    .map((level) => Math.min(9, Math.round(level * 40)))
    .join("");
  return (
    <div className="chat-form is-recording">
      <button
        type="button"
        className="chat-round"
        aria-label={pick(lang, "Hủy ghi âm", "Отменить запись")}
        onClick={onCancel}
      >
        <ChatIcon name="clear" />
      </button>
      <span className="chat-recording" role="status">
        <i aria-hidden="true" />
        <span>{durationText(recording.seconds)}</span>
        <ChatWave peaks={peaks.padStart(40, "0")} share={1} />
      </span>
      <button
        type="button"
        className="chat-send"
        aria-label={pick(lang, "Gửi tin nhắn thoại", "Отправить запись")}
        onClick={onSend}
      >
        <SendIcon />
      </button>
    </div>
  );
}

const SendIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M3.4 20.4 21.6 12 3.4 3.6l-.1 6.6L15 12 3.3 13.8z" />
  </svg>
);

/** People whose names start with what follows the @ before the cursor. */
function mentionsFor(person, me, query, lang) {
  if (query === null || person.kind !== "group") return [];
  const all = {
    id: "all",
    username: "all",
    hint: pick(lang, "Mọi người trong nhóm", "Все участники группы"),
  };
  const wanted = fold(query);
  return [...person.members.filter((member) => member.id !== me), all]
    .filter(({ id, username }) =>
      [username, nameIn(person, id)].some((name) =>
        fold(name).startsWith(wanted),
      ),
    )
    .slice(0, MAX_MENTIONS);
}

/**
 * The field for new messages. `mode` is null or `{ type, message }` while
 * answering or correcting one; `onSend(content, files)` takes what is written.
 */
export function ChatComposer({ person, mode, onMode, onSend, onEdit }) {
  const { user, lang, notify } = useTrainer();
  const { act, attachment, setAttachment, draftOf, saveDraft } = useChat();
  const { id } = person;
  const [text, setText] = useState(() => draftOf(id));
  const [cursor, setCursor] = useState(0);
  const [files, setFiles] = useState([]);
  const [choice, setChoice] = useState(0);
  const [isPolling, setPolling] = useState(false);
  const [isDropping, setDropping] = useState(false);
  const { recording, start, stop, cancel } = useRecorder();
  const form = useRef(null);
  const field = useRef(null);
  const pictures = useRef(null);
  const anything = useRef(null);
  const typedAt = useRef(0);
  // Where the cursor goes once the text it belongs to is in the field.
  const caret = useRef(null);
  const isEditing = mode?.type === "edit";
  const isEmpty = !text.trim() && !files.length;

  const query = mentionQuery(text, cursor);
  const mentions = mentionsFor(person, user.id, query, lang);

  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight + 2, MAX_HEIGHT)}px`;
    if (caret.current === null) return;
    element.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [text, recording]);

  const begin = useEffectEvent(() => {
    if (isEditing) setText(mode.message.text);
    if (mode) field.current?.focus();
  });
  const editedId = isEditing ? mode.message.id : null;
  useEffect(() => {
    begin();
    // What was being written before comes back afterwards.
    return () => {
      if (editedId) setText(draftOf(id));
    };
  }, [mode, editedId, id, draftOf]);

  function write(next, position = next.length) {
    setText(next);
    setCursor(position);
    setChoice(0);
    if (isEditing) return;
    saveDraft(id, next);
    if (!next.trim() || Date.now() - typedAt.current < TYPING_EVERY_MS) return;
    typedAt.current = Date.now();
    act("typing", { with: id }).catch(() => {});
  }
  /** Puts something in at the cursor, in place of the last `length` letters. */
  function insert(value, length = 0) {
    const element = field.current;
    const { selectionStart, selectionEnd } = element;
    const from = selectionStart - length;
    caret.current = from + value.length;
    write(
      text.slice(0, from) + value + text.slice(selectionEnd),
      from + value.length,
    );
    // On a phone this would open the keyboard over the emoji.
    if (window.matchMedia("(hover: hover)").matches) element.focus();
  }
  const mention = ({ username }) => insert(`@${username} `, query.length + 1);

  function add(list) {
    if (isEditing) return;
    const chosen = [...list].slice(0, MAX_FILES - files.length);
    if (chosen.length < list.length)
      notify(
        pick(
          lang,
          `Mỗi tin nhắn đính kèm tối đa ${MAX_FILES} tệp.`,
          `Не больше ${MAX_FILES} файлов в сообщении.`,
        ),
      );
    setFiles((old) => [
      ...old,
      ...chosen.map((file) => ({
        key: `${file.name}-${file.size}-${Math.random()}`,
        name: file.name,
        kind: file.type.split("/")[0],
        url: URL.createObjectURL(file),
        ready: prepareFile(file),
      })),
    ]);
    field.current?.focus();
  }
  const choose = (e) => {
    add(e.target.files);
    e.target.value = "";
  };
  // Files can be dropped anywhere in the conversation.
  const onDrop = useEffectEvent((list) => add(list));
  useEffect(() => {
    const area = form.current.closest(".chat-thread");
    const hasFiles = (e) => e.dataTransfer?.types.includes("Files");
    const over = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDropping(true);
    };
    const leave = (e) => {
      if (!area.contains(e.relatedTarget)) setDropping(false);
    };
    const drop = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDropping(false);
      onDrop(e.dataTransfer.files);
    };
    area.addEventListener("dragover", over);
    area.addEventListener("dragleave", leave);
    area.addEventListener("drop", drop);
    return () => {
      area.removeEventListener("dragover", over);
      area.removeEventListener("dragleave", leave);
      area.removeEventListener("drop", drop);
    };
  }, []);

  /** Sends something that is not typed, with the answer it may belong to. */
  function sendNow(content, attached) {
    onSend(
      {
        ...content,
        ...(mode?.type === "reply" ? { replyTo: mode.message.id } : {}),
      },
      attached,
    );
    if (mode) onMode(null);
  }
  function submit(e) {
    e?.preventDefault();
    if (isEmpty) return;
    if (isEditing) {
      onEdit(mode.message, text);
      return onMode(null);
    }
    sendNow(
      {
        text: text.trim(),
        ...(attachment
          ? {
              question: {
                attemptId: attachment.attemptId,
                index: attachment.index,
              },
            }
          : {}),
      },
      files,
    );
    write("");
    typedAt.current = 0;
    setFiles([]);
    setAttachment(null);
    field.current?.focus();
  }

  async function record() {
    try {
      await start();
    } catch (error) {
      notify(deviceError(error, lang));
    }
  }
  async function sendRecording() {
    const file = await stop();
    if (file)
      sendNow({}, [
        { name: file.name, kind: "audio", ready: Promise.resolve(file) },
      ]);
  }
  function sendPlace() {
    if (
      !window.confirm(
        pick(
          lang,
          "Gửi vị trí hiện tại của bạn vào cuộc trò chuyện này?",
          "Отправить ваше текущее местоположение в этот чат?",
        ),
      )
    )
      return;
    const fail = () =>
      notify(
        pick(
          lang,
          "Không lấy được vị trí. Hãy cho phép trang dùng vị trí của bạn.",
          "Не удалось определить место. Разрешите доступ к геопозиции.",
        ),
      );
    if (!navigator.geolocation) return fail();
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        sendNow({ place: { lat: coords.latitude, lng: coords.longitude } }),
      fail,
      { timeout: 15000, maximumAge: 60000 },
    );
  }

  function onKeyDown(e) {
    if (mentions.length) {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (step) {
        e.preventDefault();
        return setChoice((choice + step + mentions.length) % mentions.length);
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        return mention(mentions[choice]);
      }
    }
    if (e.key === "Escape" && (mode || mentions.length)) {
      // The first Escape is for this, the next one for the chat around it.
      e.stopPropagation();
      return mentions.length ? setCursor(0) : onMode(null);
    }
    // Enter also confirms a word in Vietnamese input methods.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing)
      submit(e);
  }

  if (recording)
    return (
      <div ref={form}>
        <VoiceForm
          recording={recording}
          onCancel={cancel}
          onSend={sendRecording}
        />
      </div>
    );
  const quickEmoji = person.emoji || DEFAULT_EMOJI;
  const photoText = pick(lang, "Ảnh hoặc video", "Фото или видео");
  const voiceText = pick(lang, "Ghi tin nhắn thoại", "Голосовое сообщение");
  return (
    <>
      <form ref={form} className="chat-form" onSubmit={submit}>
        {isDropping && (
          <div className="chat-drop" aria-hidden="true">
            {pick(lang, "Thả tệp vào đây để gửi", "Перетащите файлы сюда")}
          </div>
        )}
        {mode && (
          <Banner
            title={
              isEditing
                ? pick(lang, "Chỉnh sửa tin nhắn", "Изменение сообщения")
                : `${pick(lang, "Trả lời", "Ответ")} ${
                    mode.message.from === user.id
                      ? pick(lang, "chính mình", "себе")
                      : nameIn(person, mode.message.from)
                  }:`
            }
            text={
              !isEditing &&
              messageText(mode.message, {
                me: user.id,
                lang,
                nameOf: (other) => nameIn(person, other),
              })
            }
            label={pick(lang, "Hủy", "Отмена")}
            onClose={() => onMode(null)}
          />
        )}
        {attachment && !isEditing && (
          <Banner
            title={pick(
              lang,
              `Kèm câu ${attachment.index + 1}:`,
              `Вопрос ${attachment.index + 1}:`,
            )}
            text={<span lang="ru">{attachment.prompt}</span>}
            label={pick(lang, "Bỏ đính kèm", "Убрать вопрос")}
            onClose={() => setAttachment(null)}
          />
        )}
        {files.length > 0 && (
          <ul className="chat-files-chosen">
            {files.map((file) => (
              <li key={file.key} title={file.name}>
                {file.kind === "image" ? (
                  <img src={file.url} alt={file.name} />
                ) : file.kind === "video" ? (
                  <video src={file.url} muted preload="metadata" />
                ) : (
                  <span>
                    <ChatIcon
                      name={file.kind === "audio" ? "listen" : "file"}
                    />
                    {file.name}
                  </span>
                )}
                <button
                  type="button"
                  className="chat-round"
                  aria-label={pick(
                    lang,
                    `Bỏ ${file.name}`,
                    `Убрать ${file.name}`,
                  )}
                  onClick={() => {
                    URL.revokeObjectURL(file.url);
                    setFiles((old) => old.filter((other) => other !== file));
                  }}
                >
                  <ChatIcon name="close" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {mentions.length > 0 && (
          <ul
            className="chat-mentions"
            role="listbox"
            aria-label={pick(lang, "Nhắc đến", "Упомянуть")}
          >
            {mentions.map((member, i) => (
              <li
                key={member.id}
                role="option"
                aria-selected={i === choice}
                onPointerDown={(e) => {
                  e.preventDefault();
                  mention(member);
                }}
              >
                {member.hint ? (
                  <span className="chat-mention-all" aria-hidden="true">
                    @
                  </span>
                ) : (
                  <ChatAvatar person={{ ...member, kind: "person" }} />
                )}
                <span>
                  <strong>@{member.username}</strong>
                  <small>
                    {member.hint || person.nicknames?.[member.id] || ""}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        )}
        {!isEditing && (
          <div className="chat-form-tools">
            <ChatMenu
              icon="plus"
              className="chat-round"
              label={pick(lang, "Đính kèm", "Прикрепить")}
              items={[
                {
                  icon: "image",
                  text: photoText,
                  run: () => pictures.current.click(),
                },
                {
                  icon: "file",
                  text: pick(lang, "Tệp", "Файл"),
                  run: () => anything.current.click(),
                },
                { icon: "mic", text: voiceText, run: record },
                person.kind === "group" && {
                  icon: "poll",
                  text: pick(lang, "Bình chọn", "Опрос"),
                  run: () => setPolling(true),
                },
                {
                  icon: "place",
                  text: pick(lang, "Vị trí của tôi", "Моё местоположение"),
                  run: sendPlace,
                },
              ]}
            />
            <button
              type="button"
              className="chat-round is-extra"
              aria-label={photoText}
              title={photoText}
              onClick={() => pictures.current.click()}
            >
              <ChatIcon name="image" />
            </button>
            <button
              type="button"
              className="chat-round is-extra"
              aria-label={voiceText}
              title={voiceText}
              onClick={record}
            >
              <ChatIcon name="mic" />
            </button>
          </div>
        )}
        <div className="chat-field">
          <textarea
            ref={field}
            value={text}
            maxLength={MAX_TEXT}
            rows={1}
            enterKeyHint="send"
            aria-label={pick(lang, "Nội dung tin nhắn", "Текст сообщения")}
            placeholder={pick(lang, "Nhập tin nhắn…", "Напишите сообщение…")}
            onChange={(e) => write(e.target.value, e.target.selectionStart)}
            onSelect={(e) => setCursor(e.target.selectionStart)}
            onPaste={(e) => {
              const { clipboardData } = e;
              // Text programs also offer a picture of what was copied.
              if (!clipboardData.files.length || clipboardData.getData("text"))
                return;
              e.preventDefault();
              add(clipboardData.files);
            }}
            onKeyDown={onKeyDown}
          />
          <ChatPopoverButton
            icon="smile"
            className="chat-round"
            label={pick(lang, "Emoji và nhãn dán", "Эмодзи и стикеры")}
          >
            {(close) => (
              <ChatEmoji
                onEmoji={insert}
                onSticker={
                  isEditing
                    ? null
                    : (sticker) => {
                        close();
                        sendNow({ sticker });
                      }
                }
              />
            )}
          </ChatPopoverButton>
        </div>
        {isEmpty && !isEditing ? (
          <button
            type="button"
            className="chat-send is-emoji"
            aria-label={pick(
              lang,
              `Gửi ${quickEmoji}`,
              `Отправить ${quickEmoji}`,
            )}
            title={pick(lang, `Gửi ${quickEmoji}`, `Отправить ${quickEmoji}`)}
            onClick={() => sendNow({ text: quickEmoji })}
          >
            {quickEmoji}
          </button>
        ) : (
          <button
            className="chat-send"
            aria-label={pick(lang, "Gửi", "Отправить")}
            title={pick(lang, "Gửi (Enter)", "Отправить (Enter)")}
            disabled={isEmpty}
          >
            <SendIcon />
          </button>
        )}
        <input
          ref={pictures}
          type="file"
          accept="image/*,video/*"
          multiple
          hidden
          onChange={choose}
        />
        <input ref={anything} type="file" multiple hidden onChange={choose} />
      </form>
      {/* It is a form of its own. */}
      {isPolling && (
        <ChatPollDialog
          onSend={(poll) => sendNow({ poll })}
          onClose={() => setPolling(false)}
        />
      )}
    </>
  );
}
