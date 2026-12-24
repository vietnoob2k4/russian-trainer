"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { ChatAvatar } from "@/components/chat/chat-avatar";
import { ChatDialog } from "@/components/chat/chat-dialog";
import { ChatIcon } from "@/components/chat/chat-icon";
import { postFileUrl } from "@/lib/client/chat-media";
import {
  chooseFiles,
  releaseFile,
  uploadAll,
} from "@/lib/client/social-upload";
import { MAX_TEXT } from "@/lib/shared/chat";
import { pick } from "@/lib/shared/i18n";
import {
  AUDIENCES,
  BACKGROUNDS,
  MAX_STORY,
  POST_REACTIONS,
  STORY_AUDIENCES,
} from "@/lib/shared/social";
import { Ago } from "./social-parts";
import { AudienceMenu } from "./social-pickers";
import { useSocial } from "./social-provider";

const SHOW_MS = 7000;
const TICK_MS = 100;

/** Stories by their authors: the user first, then those with something new. */
function groupsOf(stories, me) {
  const groups = new Map();
  for (const story of stories)
    groups.set(story.by, [...(groups.get(story.by) || []), story]);
  const rank = ([by, own]) =>
    by === me ? 0 : own.some((story) => !story.seen) ? 1 : 2;
  const last = ([, own]) => own.at(-1).id;
  return [...groups]
    .sort((a, b) => rank(a) - rank(b) || (last(a) < last(b) ? 1 : -1))
    .map(([by, own]) => ({ by, stories: own }));
}

/** A story as it looks, small or large. */
function StoryFace({ story, isLarge = false, video }) {
  const { text, background, file } = story;
  const url = file && postFileUrl(file.id);
  return (
    <div className={`social-story-face social-background is-${background}`}>
      {file?.kind === "image" && <img src={url} alt="" />}
      {file?.kind === "video" && (
        <video
          ref={video}
          src={isLarge ? url : `${url}#t=0.1`}
          preload="metadata"
          playsInline
          muted={!isLarge}
          tabIndex={-1}
        />
      )}
      {text && <p className={file ? "is-caption" : ""}>{text}</p>}
    </div>
  );
}

function CreateDialog({ onClose }) {
  const { lang, notify } = useTrainer();
  const { act, refreshStories } = useSocial();
  const [text, setText] = useState("");
  const [background, setBackground] = useState(BACKGROUNDS[0]);
  const [audience, setAudience] = useState("friends");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef(null);
  const isEmpty = !text.trim() && !file;
  async function publish(e) {
    e.preventDefault();
    if (isEmpty || busy) return;
    setBusy(true);
    setError("");
    try {
      await act("story-add", {
        text: text.trim(),
        background,
        audience,
        files: await uploadAll(file ? [file] : [], { lang }),
      });
      await refreshStories();
      if (file) releaseFile(file);
      onClose();
      notify(
        pick(
          lang,
          "Đã đăng tin. Tin tự ẩn sau 24 giờ.",
          "История опубликована и исчезнет через 24 часа.",
        ),
      );
    } catch (e2) {
      setError(e2.message);
      setBusy(false);
    }
  }
  return (
    <ChatDialog
      title={pick(lang, "Tạo tin", "Новая история")}
      onClose={() => !busy && onClose()}
      className="social-dialog"
    >
      <form className="chat-fields" onSubmit={publish}>
        <div
          className={`social-story-draft social-background is-${background}`}
        >
          {file?.kind === "image" && <img src={file.url} alt={file.name} />}
          {file?.kind === "video" && (
            <video src={file.url} muted preload="metadata" />
          )}
          <textarea
            value={text}
            maxLength={MAX_STORY}
            rows={4}
            className={file ? "is-caption" : ""}
            aria-label={pick(lang, "Nội dung tin", "Текст истории")}
            placeholder={pick(lang, "Viết gì đó…", "Напишите что-нибудь…")}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <div className="social-composer-tools">
          <button
            type="button"
            className="social-button"
            onClick={() => input.current.click()}
          >
            <ChatIcon name="image" />
            {file
              ? pick(lang, "Đổi ảnh", "Другое фото")
              : pick(lang, "Ảnh, video", "Фото, видео")}
          </button>
          {file ? (
            <button
              type="button"
              className="social-button"
              onClick={() => {
                releaseFile(file);
                setFile(null);
              }}
            >
              <ChatIcon name="close" />
              {pick(lang, "Bỏ ảnh", "Убрать")}
            </button>
          ) : (
            <div
              className="social-swatches"
              role="group"
              aria-label={pick(lang, "Màu nền", "Цвет фона")}
            >
              {BACKGROUNDS.map((name, i) => (
                <button
                  key={name}
                  type="button"
                  className={`social-background is-${name}`}
                  aria-pressed={background === name}
                  aria-label={pick(lang, `Nền màu ${i + 1}`, `Фон ${i + 1}`)}
                  onClick={() => setBackground(name)}
                />
              ))}
            </div>
          )}
        </div>
        {error && (
          <p className="social-error" role="alert">
            {error}
          </p>
        )}
        <footer>
          <AudienceMenu
            value={{ audience }}
            only={STORY_AUDIENCES}
            onChange={(next) => setAudience(next.audience)}
          />
          <button className="chat-button is-main" disabled={isEmpty || busy}>
            {busy
              ? pick(lang, "Đang đăng…", "Публикация…")
              : pick(lang, "Đăng tin", "Опубликовать")}
          </button>
        </footer>
        <input
          ref={input}
          type="file"
          accept="image/*,video/*"
          hidden
          onChange={(e) => {
            const { chosen, refused } = chooseFiles(e.target.files, lang);
            if (refused) setError(refused);
            if (chosen.length) {
              if (file) releaseFile(file);
              setFile(chosen[0]);
              setError("");
            }
            e.target.value = "";
          }}
        />
      </form>
    </ChatDialog>
  );
}

/** Reacting to a story, and answering it with a message. */
function Answer({ story, onReact, onWriting, onNote }) {
  const { lang } = useTrainer();
  const { act } = useChat();
  const { contactOf, personOf } = useSocial();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const contact = contactOf(story.by);
  const { username } = personOf(story.by);
  return (
    <div className="social-story-answer">
      {contact && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!text.trim() || busy) return;
            setBusy(true);
            try {
              await act("send", {
                with: story.by,
                text: text.trim(),
                shared: { kind: "story", id: story.id },
              });
              setText("");
              onNote(pick(lang, "Đã gửi tin nhắn.", "Сообщение отправлено."));
            } catch (error) {
              onNote(error.message);
            }
            setBusy(false);
          }}
        >
          <input
            type="text"
            value={text}
            maxLength={MAX_TEXT}
            aria-label={pick(
              lang,
              `Trả lời ${username} qua tin nhắn`,
              `Ответить: ${username}`,
            )}
            placeholder={pick(
              lang,
              `Trả lời ${username}…`,
              `Ответить: ${username}…`,
            )}
            onFocus={() => onWriting(true)}
            onBlur={() => onWriting(false)}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            className="chat-round"
            aria-label={pick(lang, "Gửi", "Отправить")}
            disabled={!text.trim() || busy}
          >
            <ChatIcon name="send" />
          </button>
        </form>
      )}
      <div role="group" aria-label={pick(lang, "Cảm xúc", "Реакция")}>
        {Object.entries(POST_REACTIONS).map(([emoji, name]) => (
          <button
            key={emoji}
            type="button"
            aria-pressed={story.reaction === emoji}
            aria-label={pick(lang, ...name)}
            onClick={() => onReact(emoji)}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}

function Views({ views }) {
  const { lang } = useTrainer();
  const { personOf } = useSocial();
  return (
    <details className="social-story-views">
      <summary>
        <ChatIcon name="eye" />
        {pick(
          lang,
          `${views.length} người đã xem`,
          `Просмотры: ${views.length}`,
        )}
      </summary>
      <ul>
        {views.map(({ by, emoji }) => (
          <li key={by}>
            <ChatAvatar person={{ ...personOf(by), kind: "person" }} />
            {personOf(by).username} {emoji}
          </li>
        ))}
      </ul>
    </details>
  );
}

/**
 * Stories one after another, from the ones of `start` on. They go on by
 * themselves unless they are paused, being answered, or motion is unwanted.
 */
function StoryViewer({ groups, start, onClose }) {
  const { lang } = useTrainer();
  const { me, act, personOf, refreshStories, home } = useSocial();
  // The list as it was at first: seen stories would change places in it.
  const [shown] = useState(groups);
  const [place, setPlace] = useState(() => {
    const group = shown.findIndex(({ by }) => by === start);
    const next = shown[group].stories.findIndex((story) => !story.seen);
    return { group, index: Math.max(0, next) };
  });
  const [share, setShare] = useState(0);
  const [isPaused, setPaused] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [isWriting, setWriting] = useState(false);
  const [reactions, setReactions] = useState({});
  // What came of the last thing that was done here.
  const [note, setNote] = useState("");
  const video = useRef(null);
  const { by, stories } = shown[place.group];
  const story = stories[place.index];
  const { username } = personOf(by);
  const isOwn = by === me;
  const isStill = isPaused || isWriting;

  function move(step) {
    setShare(0);
    setNote("");
    const index = place.index + step;
    if (stories[index]) return setPlace({ ...place, index });
    const group = place.group + step;
    if (!shown[group]) return step > 0 ? onClose() : undefined;
    setPlace({
      group,
      index: step > 0 ? 0 : shown[group].stories.length - 1,
    });
  }
  const next = useEffectEvent(() => move(1));
  const { id, file } = story;
  const isVideo = file?.kind === "video";
  useEffect(() => {
    if (!isOwn) act("story-seen", { id }).catch(() => {});
  }, [act, id, isOwn]);
  useEffect(() => {
    if (isStill || isVideo) return;
    const timer = setInterval(
      () => setShare((old) => Math.min(1, old + TICK_MS / SHOW_MS)),
      TICK_MS,
    );
    return () => clearInterval(timer);
  }, [id, isStill, isVideo]);
  useEffect(() => {
    if (share >= 1) next();
  }, [share]);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const follow = () =>
      element.duration && setShare(element.currentTime / element.duration);
    element.addEventListener("timeupdate", follow);
    if (isStill) element.pause();
    // Browsers may refuse sound before the first click: then without it.
    else
      element.play().catch(() => {
        element.muted = true;
        element.play().catch(() => {});
      });
    return () => element.removeEventListener("timeupdate", follow);
  }, [id, isStill]);
  const refresh = useEffectEvent(() => refreshStories());
  useEffect(() => () => void refresh(), []);

  async function react(emoji) {
    try {
      await act("story-react", { id, emoji });
      setReactions((old) => ({ ...old, [id]: emoji }));
      setNote(pick(lang, `Đã gửi ${emoji}`, `Отправлено: ${emoji}`));
    } catch (e) {
      setNote(e.message);
    }
  }
  async function remove() {
    setPaused(true);
    if (!window.confirm(pick(lang, "Xóa tin này?", "Удалить эту историю?")))
      return;
    try {
      await act("story-delete", { id });
      onClose();
    } catch (e) {
      setNote(e.message);
    }
  }
  return (
    <ChatDialog
      title={
        isOwn
          ? pick(lang, "Tin của bạn", "Ваша история")
          : pick(lang, `Tin của ${username}`, `История: ${username}`)
      }
      onClose={onClose}
      className="is-viewer social-story-viewer"
    >
      <div
        className="social-story"
        onKeyDown={(e) => {
          if (e.target.matches("input")) return;
          if (e.key === "ArrowLeft") move(-1);
          if (e.key === "ArrowRight") move(1);
        }}
      >
        <div className="social-story-bars" aria-hidden="true">
          {stories.map((other, i) => (
            <i
              key={other.id}
              style={{
                "--share": i < place.index ? 1 : i === place.index ? share : 0,
              }}
            />
          ))}
        </div>
        <div className="social-story-by">
          <ChatAvatar person={{ ...personOf(by), kind: "person" }} />
          <strong>{username}</strong>
          <Ago value={story.createdAt} />
          <span
            className="social-audience"
            role="img"
            aria-label={pick(lang, ...AUDIENCES[story.audience].name)}
            title={pick(lang, ...AUDIENCES[story.audience].name)}
          >
            <ChatIcon name={AUDIENCES[story.audience].icon} />
          </span>
          <button
            type="button"
            className="chat-round"
            aria-label={
              isPaused
                ? pick(lang, "Tiếp tục", "Продолжить")
                : pick(lang, "Tạm dừng", "Пауза")
            }
            onClick={() => setPaused(!isPaused)}
          >
            <ChatIcon name={isPaused ? "play" : "pause"} />
          </button>
          {(isOwn || home.me?.moderator) && (
            <button
              type="button"
              className="chat-round"
              aria-label={pick(lang, "Xóa tin", "Удалить историю")}
              onClick={remove}
            >
              <ChatIcon name="clear" />
            </button>
          )}
        </div>
        <StoryFace key={`face ${id}`} story={story} isLarge video={video} />
        <button
          type="button"
          className="chat-round is-previous"
          aria-label={pick(lang, "Tin trước", "Назад")}
          disabled={!place.group && !place.index}
          onClick={() => move(-1)}
        >
          <ChatIcon name="previous" />
        </button>
        <button
          type="button"
          className="chat-round is-next"
          aria-label={pick(lang, "Tin sau", "Вперёд")}
          onClick={() => move(1)}
        >
          <ChatIcon name="next" />
        </button>
        {isOwn ? (
          <Views views={story.views || []} />
        ) : (
          <Answer
            key={`answer ${id}`}
            story={{ ...story, reaction: reactions[id] ?? story.reaction }}
            onReact={react}
            onWriting={setWriting}
            onNote={setNote}
          />
        )}
        <p className="social-story-note" role="status">
          {note}
        </p>
      </div>
    </ChatDialog>
  );
}

/** The row of stories above the feed. */
export function Stories() {
  const { lang } = useTrainer();
  const { me, stories, personOf } = useSocial();
  const [open, setOpen] = useState(null);
  const [isCreating, setCreating] = useState(false);
  const groups = groupsOf(stories, me);
  return (
    <section
      className="social-stories"
      aria-label={pick(lang, "Tin trong 24 giờ", "Истории за 24 часа")}
    >
      <ul>
        <li>
          <button
            type="button"
            className="social-story-new"
            onClick={() => setCreating(true)}
          >
            <ChatAvatar person={{ ...personOf(me), kind: "person" }} />
            <i>
              <ChatIcon name="plus" />
            </i>
            <b>{pick(lang, "Tạo tin", "Создать историю")}</b>
          </button>
        </li>
        {groups.map(({ by, stories: own }) => {
          const { username } = personOf(by);
          const isNew = own.some((story) => !story.seen);
          const story = own.find((other) => !other.seen) || own.at(-1);
          return (
            <li key={by}>
              <button
                type="button"
                className={`social-story-card ${isNew ? "is-new" : ""}`}
                aria-label={
                  by === me
                    ? pick(lang, "Xem tin của bạn", "Ваша история")
                    : pick(
                        lang,
                        `Xem tin của ${username}${isNew ? ", có tin mới" : ""}`,
                        `История: ${username}${isNew ? ", новая" : ""}`,
                      )
                }
                onClick={() => setOpen(by)}
              >
                <StoryFace story={story} />
                <ChatAvatar person={{ ...personOf(by), kind: "person" }} />
                <b>{by === me ? pick(lang, "Tin của bạn", "Вы") : username}</b>
              </button>
            </li>
          );
        })}
      </ul>
      {isCreating && <CreateDialog onClose={() => setCreating(false)} />}
      {open && (
        <StoryViewer
          groups={groups}
          start={open}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}
