"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { ChatEmoji } from "@/components/chat/chat-emoji";
import { ChatIcon } from "@/components/chat/chat-icon";
import { ChatMenu, ChatPopoverButton } from "@/components/chat/chat-menu";
import { ChatSticker } from "@/components/chat/chat-sticker";
import {
  commentsIn,
  emptyThread,
  isLoaded,
  withComment,
  withPage,
  withoutComment,
} from "@/lib/client/social-thread";
import {
  chooseFiles,
  releaseFile,
  uploadAll,
} from "@/lib/client/social-upload";
import { pick } from "@/lib/shared/i18n";
import { MAX_COMMENT } from "@/lib/shared/social";
import { SocialField } from "./social-field";
import { SocialMedia } from "./social-media";
import { Ago, Face, PersonName } from "./social-parts";
import { useSocial } from "./social-provider";
import { LikeButton, ReactionCount } from "./social-reactions";
import { ReportDialog } from "./social-report-dialog";
import { SocialText, TextTools } from "./social-text";

/** Where a comment or an answer is written. */
function CommentForm({ start = "", label, onSend, isFocused }) {
  const { lang, notify } = useTrainer();
  const { me, mentionable } = useSocial();
  const [text, setText] = useState(start);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const field = useRef(null);
  const input = useRef(null);
  const isEmpty = !text.trim() && !file;

  useEffect(() => {
    if (isFocused) field.current.focus();
  }, [isFocused]);

  function choose(files) {
    const { chosen, refused } = chooseFiles([...files].slice(0, 1), lang);
    if (refused) notify(refused);
    if (file && chosen.length) releaseFile(file);
    if (chosen.length) setFile(chosen[0]);
  }
  async function send(content) {
    if (busy) return;
    setBusy(true);
    try {
      const files = file && !content.sticker ? [file] : [];
      await onSend({ ...content, files: await uploadAll(files, { lang }) });
      if (!content.sticker) {
        if (file) releaseFile(file);
        setFile(null);
        setText("");
      }
    } catch (e) {
      notify(e.message);
    }
    setBusy(false);
  }
  const submit = () => !isEmpty && send({ text: text.trim() });
  return (
    <form
      className="social-comment-form"
      aria-busy={busy}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Face id={me} />
      <div className="social-comment-field">
        <SocialField
          ref={field}
          value={text}
          onChange={setText}
          people={mentionable}
          onEnter={submit}
          label={label}
          placeholder={label}
          maxLength={MAX_COMMENT}
          enterKeyHint="send"
          onPaste={(e) => {
            const { files } = e.clipboardData;
            if (!files.length || e.clipboardData.getData("text")) return;
            e.preventDefault();
            choose(files);
          }}
        />
        {file && (
          <div className="social-comment-file">
            {file.kind === "image" ? (
              <img src={file.url} alt={file.name} />
            ) : (
              <video src={file.url} muted preload="metadata" />
            )}
            <button
              type="button"
              className="chat-round"
              aria-label={pick(lang, "Bỏ ảnh", "Убрать фото")}
              onClick={() => {
                releaseFile(file);
                setFile(null);
              }}
            >
              <ChatIcon name="close" />
            </button>
          </div>
        )}
        <div className="social-comment-tools">
          <ChatPopoverButton
            icon="smile"
            className="chat-round"
            label={pick(lang, "Emoji và nhãn dán", "Эмодзи и стикеры")}
          >
            {(close) => (
              <ChatEmoji
                onEmoji={(emoji) => field.current.insert(emoji)}
                onSticker={(sticker) => {
                  close();
                  void send({ sticker });
                }}
              />
            )}
          </ChatPopoverButton>
          <button
            type="button"
            className="chat-round"
            aria-label={pick(lang, "Đính kèm ảnh", "Прикрепить фото")}
            title={pick(lang, "Đính kèm ảnh", "Прикрепить фото")}
            onClick={() => input.current.click()}
          >
            <ChatIcon name="camera" />
          </button>
          <button
            className="chat-round is-send"
            aria-label={pick(lang, "Gửi bình luận", "Отправить комментарий")}
            title={pick(lang, "Gửi (Enter)", "Отправить (Enter)")}
            disabled={isEmpty || busy}
          >
            <ChatIcon name="send" />
          </button>
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*,video/*"
          hidden
          onChange={(e) => {
            choose(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
    </form>
  );
}

/** Changes the text of a comment in its place. */
function CommentEditor({ comment, onSave, onClose }) {
  const { lang } = useTrainer();
  const { mentionable } = useSocial();
  const [text, setText] = useState(comment.text);
  const field = useRef(null);
  useEffect(() => field.current.focus(), []);
  const isReady = !!(text.trim() || comment.files);
  const save = () => isReady && onSave(text.trim());
  return (
    <form
      className="social-comment-editor"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <SocialField
        ref={field}
        value={text}
        onChange={setText}
        people={mentionable}
        onEnter={save}
        label={pick(lang, "Sửa bình luận", "Изменить комментарий")}
        maxLength={MAX_COMMENT}
      />
      <div>
        <button type="button" className="social-link" onClick={onClose}>
          {pick(lang, "Hủy", "Отмена")}
        </button>
        <button className="social-link" disabled={!isReady}>
          {pick(lang, "Lưu", "Сохранить")}
        </button>
      </div>
    </form>
  );
}

function Comment({ comment, post, isTarget, onChange, onRemove, onReply }) {
  const { lang } = useTrainer();
  const { me, home, change, personOf } = useSocial();
  const [mode, setMode] = useState(null);
  const row = useRef(null);
  const { id, by, text, sticker, files } = comment;
  const isOwn = by === me;
  const mayRemove = isOwn || post.by === me || home.me?.moderator;
  const { username } = personOf(by);

  useEffect(() => {
    if (isTarget) row.current.scrollIntoView({ block: "center" });
  }, [isTarget]);

  async function react(emoji) {
    const answer = await change("react-comment", { id, emoji });
    if (answer) onChange(answer);
  }
  async function save(next) {
    const answer = await change("edit-comment", { id, text: next });
    if (!answer) return;
    onChange(answer);
    setMode(null);
  }
  return (
    <div
      ref={row}
      className={`social-comment ${isTarget ? "is-target" : ""}`}
      id={`comment-${id}`}
    >
      <Face id={by} />
      <div className="social-comment-body">
        {mode === "edit" ? (
          <CommentEditor
            comment={comment}
            onSave={save}
            onClose={() => setMode(null)}
          />
        ) : (
          <div className="social-comment-line">
            <div className={`social-bubble ${text ? "" : "is-bare"}`}>
              <PersonName id={by} />
              {by === post.by && (
                <small className="social-author">
                  {pick(lang, "Tác giả", "Автор")}
                </small>
              )}
              {text && <SocialText text={text} />}
              {sticker && <ChatSticker id={sticker} />}
              {files && <SocialMedia files={files} by={username} />}
              <ReactionCount
                reactions={comment.reactions}
                className="is-small"
              />
            </div>
            <ChatMenu
              className="chat-round"
              label={pick(
                lang,
                `Tùy chọn bình luận của ${username}`,
                `Действия с комментарием: ${username}`,
              )}
              items={[
                isOwn &&
                  !sticker && {
                    icon: "edit",
                    text: pick(lang, "Chỉnh sửa", "Изменить"),
                    run: () => setMode("edit"),
                  },
                !isOwn && {
                  icon: "flag",
                  text: pick(lang, "Báo cáo", "Пожаловаться"),
                  run: () => setMode("report"),
                },
                mayRemove && {
                  icon: "clear",
                  text: pick(lang, "Xóa", "Удалить"),
                  danger: true,
                  run: () => onRemove(comment),
                },
              ]}
            />
          </div>
        )}
        <div className="social-comment-actions">
          <Ago value={comment.createdAt} />
          <LikeButton
            plain
            own={comment.reactions[me]}
            onReact={react}
            className="social-link"
          />
          <button
            type="button"
            className="social-link"
            aria-label={pick(
              lang,
              `Trả lời ${username}`,
              `Ответить: ${username}`,
            )}
            onClick={() => onReply(comment)}
          >
            {pick(lang, "Trả lời", "Ответить")}
          </button>
          {comment.edited && <small>{pick(lang, "Đã sửa", "Изменено")}</small>}
        </div>
        {text && <TextTools text={text} />}
      </div>
      {mode === "report" && (
        <ReportDialog
          post={post.id}
          comment={id}
          onClose={() => setMode(null)}
        />
      )}
    </div>
  );
}

const confirmRemove = (comment, lang) =>
  window.confirm(
    comment.replies
      ? pick(
          lang,
          "Xóa bình luận này cùng các câu trả lời của nó?",
          "Удалить комментарий вместе с ответами?",
        )
      : pick(lang, "Xóa bình luận này?", "Удалить этот комментарий?"),
  );

/**
 * The comments of a post, the newest ones first loaded and last shown.
 * `focus` is the id of one to go to.
 */
export function Comments({ post, focus, isWriting }) {
  const { lang } = useTrainer();
  const { me, act, change, patchPost, subscribe, personOf } = useSocial();
  const [thread, setThread] = useState(emptyThread);
  const [error, setError] = useState("");
  const [target, setTarget] = useState(null);
  // The comment that is being answered.
  const [answering, setAnswering] = useState(null);
  const postId = post.id;

  const load = useCallback(
    async (parent = null, options = {}) => {
      setError("");
      try {
        const page = await act("comments", {
          post: postId,
          parent,
          ...options,
        });
        setThread((old) => withPage(old, parent, page));
        return page;
      } catch (e) {
        setError(e.message);
        return null;
      }
    },
    [act, postId],
  );
  useEffect(() => {
    let isOver = false;
    async function open() {
      const page = await load(null, focus ? { focus } : {});
      const found = page?.focus;
      if (!found || isOver) return;
      const answers = found.parent && (await load(found.parent));
      const isThere =
        !found.parent || answers?.comments.some(({ id }) => id === found.id);
      if (!isOver) setTarget(isThere ? found.id : found.parent);
    }
    void open();
    return () => {
      isOver = true;
    };
  }, [load, focus]);

  const apply = useCallback(
    ({ comment, isNew, post: counts }) => {
      setThread((old) => withComment(old, comment, isNew));
      if (counts) patchPost(counts.id, () => counts);
    },
    [patchPost],
  );
  useEffect(
    () =>
      subscribe((event) => {
        if (event.what === "comment" && event.comment.post === postId)
          apply(event);
        if (event.what === "comment-removed" && event.post === postId)
          setThread((old) => withoutComment(old, event));
      }),
    [apply, postId, subscribe],
  );

  async function send(content, answered) {
    const answer = await act("comment", {
      post: postId,
      ...content,
      ...(answered ? { parent: answered.id } : {}),
    });
    apply(answer);
    const { parent } = answer.comment;
    if (!parent) return;
    setAnswering(null);
    if (!isLoaded(thread, parent)) await load(parent);
  }
  async function remove(comment) {
    if (!confirmRemove(comment, lang)) return;
    const answer = await change("delete-comment", { id: comment.id });
    if (!answer) return;
    setThread((old) => withoutComment(old, comment));
    patchPost(postId, () => answer.post);
  }
  const earlier = (parent) => {
    const before = thread.older[parent || ""];
    return (
      before && (
        <button
          type="button"
          className="social-link"
          onClick={() => load(parent, { before })}
        >
          {parent
            ? pick(lang, "Xem câu trả lời trước", "Предыдущие ответы")
            : pick(lang, "Xem bình luận trước", "Предыдущие комментарии")}
        </button>
      )
    );
  };
  const show = (comment) => (
    <Comment
      comment={comment}
      post={post}
      isTarget={comment.id === target}
      onChange={apply}
      onRemove={remove}
      onReply={setAnswering}
    />
  );
  const isOff = post.commentsOff && post.by !== me;
  const answeredIn = answering && (answering.parent || answering.id);
  return (
    <section
      className="social-comments"
      aria-label={pick(lang, "Bình luận", "Комментарии")}
    >
      {error && (
        <p className="social-error" role="alert">
          {error}{" "}
          <button
            type="button"
            className="social-link"
            onClick={() => load(null)}
          >
            {pick(lang, "Thử lại", "Повторить")}
          </button>
        </p>
      )}
      {!isLoaded(thread) && !error && (
        <p className="social-hint" role="status">
          {pick(lang, "Đang tải bình luận…", "Загрузка комментариев…")}
        </p>
      )}
      {earlier(null)}
      <ul>
        {commentsIn(thread).map((comment) => {
          const { id, replies } = comment;
          const isOpen = isLoaded(thread, id);
          return (
            <li key={id}>
              {show(comment)}
              <div className="social-answers">
                {replies > 0 && !isOpen && (
                  <button
                    type="button"
                    className="social-link"
                    onClick={() => load(id)}
                  >
                    <ChatIcon name="forward" />
                    {pick(
                      lang,
                      `Xem ${replies} câu trả lời`,
                      `Показать ответы: ${replies}`,
                    )}
                  </button>
                )}
                {isOpen && (
                  <>
                    {earlier(id)}
                    <ul>
                      {commentsIn(thread, id).map((answer) => (
                        <li key={answer.id}>{show(answer)}</li>
                      ))}
                    </ul>
                  </>
                )}
                {answeredIn === id && !isOff && (
                  <CommentForm
                    key={answering.id}
                    isFocused
                    // An answer to an answer stands beside it, so it says whom.
                    start={
                      answering.by === me
                        ? ""
                        : `@${personOf(answering.by).username} `
                    }
                    label={pick(
                      lang,
                      `Trả lời ${personOf(answering.by).username}…`,
                      `Ответ: ${personOf(answering.by).username}…`,
                    )}
                    onSend={(content) => send(content, answering)}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {isOff ? (
        <p className="social-hint">
          {pick(
            lang,
            "Tác giả đã tắt bình luận cho bài viết này.",
            "Автор отключил комментарии к этой записи.",
          )}
        </p>
      ) : (
        <CommentForm
          isFocused={isWriting}
          label={pick(lang, "Viết bình luận…", "Написать комментарий…")}
          onSend={(content) => send(content, null)}
        />
      )}
    </section>
  );
}
