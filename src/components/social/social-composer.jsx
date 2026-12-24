"use client";

import { useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { ChatDialog } from "@/components/chat/chat-dialog";
import { ChatEmoji } from "@/components/chat/chat-emoji";
import { ChatIcon } from "@/components/chat/chat-icon";
import { ChatPopoverButton } from "@/components/chat/chat-menu";
import { ChatPollDialog } from "@/components/chat/chat-poll";
import {
  chooseFiles,
  releaseFile,
  uploadAll,
} from "@/lib/client/social-upload";
import { pick } from "@/lib/shared/i18n";
import {
  AUDIENCES,
  BACKGROUNDS,
  MAX_ON_BACKGROUND,
  MAX_POST,
  MAX_POST_FILES,
  feelingText,
} from "@/lib/shared/social";
import { SocialField } from "./social-field";
import { Face } from "./social-parts";
import {
  ArticleDialog,
  AudienceMenu,
  CompanionDialog,
  FeelingButton,
} from "./social-pickers";
import { ArticleCard, SharedPost } from "./social-post";
import { useSocial } from "./social-provider";

const KEY = "russo.social.audience";
const BLANK = {
  text: "",
  files: [],
  background: null,
  feeling: null,
  companions: [],
  poll: null,
  article: null,
};

/** Who saw the last post of this person, in this browser. */
function usualAudience() {
  try {
    const saved = localStorage.getItem(KEY);
    if (Object.hasOwn(AUDIENCES, saved)) return saved;
  } catch {
    // Optional preference storage.
  }
  return "members";
}
function rememberAudience(audience) {
  if (!Object.hasOwn(AUDIENCES, audience)) return;
  try {
    localStorage.setItem(KEY, audience);
  } catch {
    // The same.
  }
}

const forArticle = (article) => ({
  slug: article.slug,
  level: article.level,
  title: article.title,
  titleRu: article.title,
  category: article.categoryLabel,
  categoryRu: article.categoryLabel,
});

/** The box that opens the composer; `groupId` is for the wall of a group. */
export function ComposerTrigger({ groupId }) {
  const { lang } = useTrainer();
  const { me, write, personOf } = useSocial();
  const input = useRef(null);
  return (
    <section
      className="social-card social-trigger"
      aria-label={pick(lang, "Tạo bài viết", "Новая запись")}
    >
      <div>
        <Face id={me} />
        <button type="button" onClick={() => write({ groupId })}>
          {pick(
            lang,
            `${personOf(me).username} ơi, bạn đang nghĩ gì?`,
            "Что у вас нового?",
          )}
        </button>
      </div>
      <div className="social-actions">
        <button
          type="button"
          className="social-action"
          onClick={() => input.current.click()}
        >
          <ChatIcon name="image" />
          <span>{pick(lang, "Ảnh, video", "Фото, видео")}</span>
        </button>
        <button
          type="button"
          className="social-action"
          onClick={() => write({ groupId, dialog: "poll" })}
        >
          <ChatIcon name="poll" />
          <span>{pick(lang, "Bình chọn", "Опрос")}</span>
        </button>
        <button
          type="button"
          className="social-action"
          onClick={() => write({ groupId, dialog: "article" })}
        >
          <ChatIcon name="book" />
          <span>{pick(lang, "Bài blog", "Статья")}</span>
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*,video/*"
        multiple
        hidden
        onChange={(e) => {
          write({ groupId, chosen: [...e.target.files] });
          e.target.value = "";
        }}
      />
    </section>
  );
}

/** Shows the composer while there is something to write. */
export function Composer() {
  const { writing } = useSocial();
  return writing && <ComposerDialog start={writing} />;
}

function Chosen({ files, onRemove }) {
  const { lang } = useTrainer();
  return (
    <ul className="chat-files-chosen">
      {files.map((file) => (
        <li key={file.key} title={file.name}>
          {file.kind === "image" ? (
            <img src={file.url} alt={file.name} />
          ) : (
            <video src={file.url} muted preload="metadata" />
          )}
          <button
            type="button"
            className="chat-round"
            aria-label={pick(lang, `Bỏ ${file.name}`, `Убрать ${file.name}`)}
            onClick={() => onRemove(file)}
          >
            <ChatIcon name="close" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Something that goes with the text, with a button to leave it out. */
function Extra({ label, onRemove, children }) {
  return (
    <div className="social-extra">
      {children}
      <button
        type="button"
        className="chat-round"
        aria-label={label}
        title={label}
        onClick={onRemove}
      >
        <ChatIcon name="close" />
      </button>
    </div>
  );
}

function ComposerDialog({ start }) {
  const { lang, notify } = useTrainer();
  const { people: contacts, change: chat } = useChat();
  const {
    act,
    addPosts,
    draft,
    home,
    me,
    mentionable,
    people,
    personOf,
    tell,
    write,
  } = useSocial();
  const { post: edited, shared, groupId = null } = start;
  // Only a new post waits to be finished; answers to something do not.
  const isDraft = !edited && !shared && !start.article;
  const [content, setContent] = useState(() => ({
    ...BLANK,
    audience: groupId ? "group" : usualAudience(),
    groupId,
    ...(isDraft && draft.current),
    ...(isDraft && groupId ? { audience: "group", groupId } : {}),
    ...(start.article ? { article: forArticle(start.article) } : {}),
    ...(edited
      ? {
          text: edited.text,
          background: edited.background || null,
          feeling: edited.feeling || null,
          companions: edited.companions || [],
          audience: edited.audience,
          groupId: edited.groupId || null,
        }
      : {}),
  }));
  const [dialog, setDialog] = useState(start.dialog || null);
  const [announce, setAnnounce] = useState(true);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const field = useRef(null);
  const input = useRef(null);
  const busy = progress !== null;
  const { text, files, feeling, companions, poll, article } = content;
  const set = (changes) => setContent((old) => ({ ...old, ...changes }));

  const isPlain =
    !files.length &&
    !poll &&
    !article &&
    !shared &&
    !(edited?.files || edited?.poll || edited?.article) &&
    edited?.shared === undefined;
  const fits = isPlain && text.length <= MAX_ON_BACKGROUND;
  const background = fits ? content.background : null;
  const isEmpty =
    !text.trim() && !feeling && !files.length && !poll && !article && !shared;
  const canPost = !busy && (!isEmpty || !!edited);

  function add(list) {
    const { chosen, refused } = chooseFiles(list, lang);
    const room = MAX_POST_FILES - files.length;
    if (chosen.length > room)
      setError(
        pick(
          lang,
          `Mỗi bài viết có tối đa ${MAX_POST_FILES} ảnh hoặc video.`,
          `Не больше ${MAX_POST_FILES} фото и видео в записи.`,
        ),
      );
    else setError(refused || "");
    chosen.slice(room).forEach(releaseFile);
    set({ files: [...files, ...chosen.slice(0, room)] });
  }
  const first = useRef(start.chosen);
  useEffect(() => {
    if (first.current) add(first.current);
    first.current = null;
    if (!start.dialog) field.current.focus();
    // Only what the composer was opened with.
  }, []);

  function close() {
    if (busy) return;
    if (isDraft) draft.current = isEmpty ? null : content;
    write(null);
  }
  function discard() {
    files.forEach(releaseFile);
    draft.current = null;
    setContent((old) => ({
      ...BLANK,
      audience: old.audience,
      groupId: old.groupId,
    }));
    setError("");
    field.current.focus();
  }
  async function submit() {
    if (!canPost) return;
    setProgress(0);
    setError("");
    const { audience } = content;
    const about = {
      text: text.trim(),
      feeling,
      background,
      companions,
      audience,
    };
    try {
      if (edited) {
        const { post } = await act("edit", { id: edited.id, ...about });
        addPosts([post]);
      } else {
        const { post } = await act("publish", {
          ...about,
          groupId: content.groupId,
          files: await uploadAll(files, { lang, onProgress: setProgress }),
          ...(poll ? { poll } : {}),
          ...(article ? { article: article.slug } : {}),
          ...(shared ? { shared: shared.id } : {}),
        });
        addPosts([post]);
        tell({ what: "published", post });
        files.forEach(releaseFile);
        if (isDraft) draft.current = null;
        rememberAudience(audience);
        if (audience === "group" && announce)
          void chat("send", {
            with: content.groupId,
            text: "",
            shared: { kind: "post", id: post.id },
          });
        notify(pick(lang, "Đã đăng bài viết.", "Запись опубликована."));
      }
      write(null);
    } catch (e) {
      setError(e.message);
      setProgress(null);
    }
  }

  // Whoever cannot see the post would not hear of being named in it.
  const members = contacts?.find(({ id }) => id === content.groupId)?.members;
  const isReader = {
    friends: ({ id }) => home.friends.includes(id),
    group: ({ id }) => members?.some((member) => member.id === id),
    private: () => false,
  }[content.audience];
  const title = edited
    ? pick(lang, "Chỉnh sửa bài viết", "Изменить запись")
    : shared
      ? pick(lang, "Chia sẻ bài viết", "Поделиться записью")
      : pick(lang, "Tạo bài viết", "Новая запись");
  return (
    <ChatDialog
      title={title}
      onClose={close}
      className="social-dialog social-composer"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) e.preventDefault();
        }}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          if (!edited && !shared) add(e.dataTransfer.files);
        }}
      >
        <div className="social-composer-by">
          <Face id={me} />
          <div>
            <p>
              <strong>{personOf(me).username}</strong>
              {feeling && ` ${feelingText(feeling, lang)}`}
              {companions.length > 0 &&
                ` ${pick(lang, "cùng với", "вместе с")} ${companions
                  .map((id) => people[id]?.username)
                  .filter(Boolean)
                  .join(", ")}`}
            </p>
            {edited?.audience === "group" ? (
              <small>
                {pick(
                  lang,
                  "Bài viết trong nhóm luôn ở lại nhóm đó.",
                  "Запись группы остаётся в группе.",
                )}
              </small>
            ) : (
              <AudienceMenu
                value={content}
                onChange={set}
                withGroups={!edited}
              />
            )}
          </div>
        </div>
        <div className="social-composer-main">
          <div
            className={background ? `social-background is-${background}` : ""}
          >
            <SocialField
              ref={field}
              value={text}
              onChange={(next) => set({ text: next })}
              people={isReader ? mentionable.filter(isReader) : mentionable}
              label={pick(lang, "Nội dung bài viết", "Текст записи")}
              placeholder={
                shared
                  ? pick(
                      lang,
                      "Nói gì đó về bài viết này…",
                      "Скажите что-нибудь об этой записи…",
                    )
                  : pick(
                      lang,
                      "Bạn đang nghĩ gì? Dùng #thẻ và @tên người.",
                      "Что у вас нового? Есть #теги и @имена.",
                    )
              }
              maxLength={MAX_POST}
              onPaste={(e) => {
                const { files: pasted } = e.clipboardData;
                if (!pasted.length || e.clipboardData.getData("text")) return;
                e.preventDefault();
                if (!edited && !shared) add(pasted);
              }}
            />
          </div>
          {text.length > MAX_POST * 0.9 && (
            <small className="social-hint">
              {text.length}/{MAX_POST}
            </small>
          )}
          {files.length > 0 && (
            <Chosen
              files={files}
              onRemove={(file) => {
                releaseFile(file);
                set({ files: files.filter((other) => other !== file) });
              }}
            />
          )}
          {poll && (
            <Extra
              label={pick(lang, "Bỏ bình chọn", "Убрать опрос")}
              onRemove={() => set({ poll: null })}
            >
              <div className="social-poll-draft">
                <strong>{poll.question}</strong>
                <ul>
                  {poll.options.map((option) => (
                    <li key={option}>{option}</li>
                  ))}
                </ul>
              </div>
            </Extra>
          )}
          {article && (
            <Extra
              label={pick(lang, "Bỏ bài blog", "Убрать статью")}
              onRemove={() => set({ article: null })}
            >
              <ArticleCard article={article} />
            </Extra>
          )}
          {shared && <SharedPost post={shared.shared || shared} />}
        </div>

        <div className="social-composer-tools">
          {!edited && !shared && (
            <>
              <button
                type="button"
                className="chat-round"
                aria-label={pick(lang, "Thêm ảnh, video", "Добавить фото")}
                title={pick(lang, "Thêm ảnh, video", "Добавить фото")}
                onClick={() => input.current.click()}
              >
                <ChatIcon name="image" />
              </button>
              <button
                type="button"
                className="chat-round"
                aria-label={pick(lang, "Tạo bình chọn", "Опрос")}
                title={pick(lang, "Tạo bình chọn", "Опрос")}
                onClick={() => setDialog("poll")}
              >
                <ChatIcon name="poll" />
              </button>
              <button
                type="button"
                className="chat-round"
                aria-label={pick(lang, "Đính bài trên blog", "Статья блога")}
                title={pick(lang, "Đính bài trên blog", "Статья блога")}
                onClick={() => setDialog("article")}
              >
                <ChatIcon name="book" />
              </button>
            </>
          )}
          <button
            type="button"
            className="chat-round"
            aria-label={pick(lang, "Gắn thẻ bạn bè", "Отметить друзей")}
            title={pick(lang, "Gắn thẻ bạn bè", "Отметить друзей")}
            onClick={() => setDialog("companions")}
          >
            <ChatIcon name="invite" />
          </button>
          <FeelingButton
            className="chat-round"
            value={feeling}
            onChange={(next) => set({ feeling: next })}
          />
          <ChatPopoverButton
            content={<span aria-hidden="true">😀</span>}
            className="chat-round"
            label={pick(lang, "Chèn emoji", "Эмодзи")}
          >
            {() => (
              <ChatEmoji onEmoji={(emoji) => field.current.insert(emoji)} />
            )}
          </ChatPopoverButton>
          {fits && (
            <div
              className="social-swatches"
              role="group"
              aria-label={pick(lang, "Màu nền", "Цвет фона")}
            >
              {[null, ...BACKGROUNDS].map((name, i) => (
                <button
                  key={name || "none"}
                  type="button"
                  className={name ? `social-background is-${name}` : ""}
                  aria-pressed={background === name}
                  aria-label={
                    name
                      ? pick(lang, `Nền màu ${i}`, `Фон ${i}`)
                      : pick(lang, "Không dùng nền", "Без фона")
                  }
                  onClick={() => set({ background: name })}
                />
              ))}
            </div>
          )}
        </div>
        {!edited && content.audience === "group" && (
          <label className="social-choice">
            <input
              type="checkbox"
              checked={announce}
              onChange={(e) => setAnnounce(e.target.checked)}
            />
            {pick(
              lang,
              "Báo trong nhóm chat kèm bài viết này",
              "Сообщить в чате группы",
            )}
          </label>
        )}
        {error && (
          <p className="social-error" role="alert">
            {error}
          </p>
        )}
        <footer>
          {isDraft && !isEmpty && !busy && (
            <button type="button" className="social-link" onClick={discard}>
              {pick(lang, "Xóa nháp", "Очистить")}
            </button>
          )}
          {busy && files.length > 0 && (
            <progress
              value={progress}
              aria-label={pick(lang, "Đang tải ảnh lên", "Загрузка фото")}
            />
          )}
          <button className="chat-button is-main" disabled={!canPost}>
            {busy
              ? pick(lang, "Đang lưu…", "Сохранение…")
              : edited
                ? pick(lang, "Lưu", "Сохранить")
                : pick(lang, "Đăng", "Опубликовать")}
          </button>
        </footer>
        <input
          ref={input}
          type="file"
          accept="image/*,video/*"
          multiple
          hidden
          onChange={(e) => {
            add(e.target.files);
            e.target.value = "";
          }}
        />
      </form>
      {dialog === "poll" && (
        <ChatPollDialog
          action={pick(lang, "Thêm vào bài viết", "Добавить в запись")}
          onSend={(next) => set({ poll: next })}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "article" && (
        <ArticleDialog
          onChoose={(next) => set({ article: forArticle(next) })}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "companions" && (
        <CompanionDialog
          value={companions}
          onChange={(next) => set({ companions: next })}
          onClose={() => setDialog(null)}
        />
      )}
    </ChatDialog>
  );
}
