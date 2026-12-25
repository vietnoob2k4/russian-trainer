"use client";

import { memo, useState } from "react";
import Link from "next/link";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { ChatIcon } from "@/components/chat/chat-icon";
import { ChatMenu } from "@/components/chat/chat-menu";
import { titleOf as groupName } from "@/lib/client/chat-names";
import { isOnlyEmoji } from "@/lib/client/chat-text";
import { pick } from "@/lib/shared/i18n";
import { AUDIENCES, feelingText, socialPath } from "@/lib/shared/social";
import { Comments } from "./social-comments";
import { SocialMedia } from "./social-media";
import { Ago, Face, PersonName, PlaceLink } from "./social-parts";
import { useSocial } from "./social-provider";
import { LikeButton, ReactionCount } from "./social-reactions";
import { ReportDialog } from "./social-report-dialog";
import { SendDialog } from "./social-send";
import { SocialText, TextTools } from "./social-text";
import { SaveVocabButton } from "@/components/vocab/save-vocab-button";

const SHORT = 90;

function Audience({ post }) {
  const { lang } = useTrainer();
  const { people } = useChat();
  if (post.audience === "group") {
    const group = people?.find(({ id }) => id === post.groupId);
    return (
      <PlaceLink to={{ group: post.groupId }} className="social-audience">
        <ChatIcon name="chat" />
        {group ? groupName(group) : pick(lang, "Nhóm chat", "Группа")}
      </PlaceLink>
    );
  }
  const { icon, name } = AUDIENCES[post.audience];
  return (
    <span
      className="social-audience"
      role="img"
      aria-label={pick(lang, ...name)}
      title={pick(lang, ...name)}
    >
      <ChatIcon name={icon} />
    </span>
  );
}

/** Who the author is with: everyone up to two, and then how many more. */
function Companions({ ids }) {
  const { lang } = useTrainer();
  const shown = ids.length > 3 ? ids.slice(0, 2) : ids;
  const rest = ids.length - shown.length;
  return (
    <>
      {" "}
      {pick(lang, "cùng với", "вместе с")}{" "}
      {shown.map((id, i) => (
        <span key={id}>
          {i > 0 &&
            (i === shown.length - 1 && !rest
              ? pick(lang, " và ", " и ")
              : ", ")}
          <PersonName id={id} />
        </span>
      ))}
      {rest > 0 && pick(lang, ` và ${rest} người khác`, ` и ещё ${rest}`)}
    </>
  );
}

function PostHead({ post, children }) {
  const { lang } = useTrainer();
  return (
    <div className="social-post-head">
      <Face id={post.by} />
      <div>
        <p>
          <PersonName id={post.by} />
          {post.feeling && ` ${feelingText(post.feeling, lang)}`}
          {post.companions?.length > 0 && <Companions ids={post.companions} />}
        </p>
        <small>
          {post.pinned && (
            <span className="social-audience">
              <ChatIcon name="pin" />
              {pick(lang, "Đã ghim", "Закреплено")} ·
            </span>
          )}
          <PlaceLink to={{ post: post.id }}>
            <Ago value={post.createdAt} />
          </PlaceLink>
          {post.edited && ` · ${pick(lang, "Đã sửa", "Изменено")}`}
          {" · "}
          <Audience post={post} />
        </small>
      </div>
      {children}
    </div>
  );
}

function PostPoll({ post }) {
  const { lang } = useTrainer();
  const { me, personOf, vote } = useSocial();
  const { question, multiple, options, votes } = post.poll;
  const own = votes[me] || [];
  const voters = Object.keys(votes).length;
  return (
    <fieldset className="chat-poll social-poll" disabled={!me}>
      <legend>{question}</legend>
      {options.map(({ id, text }) => {
        const chosen = Object.keys(votes).filter((by) =>
          votes[by].includes(id),
        );
        const isOwn = own.includes(id);
        const next = isOwn
          ? own.filter((other) => other !== id)
          : [...(multiple ? own : []), id];
        return (
          <button
            key={id}
            type="button"
            role={multiple ? "checkbox" : "radio"}
            aria-checked={isOwn}
            style={{ "--share": voters ? chosen.length / voters : 0 }}
            title={me && chosen.map((by) => personOf(by).username).join(", ")}
            onClick={() => vote(post.id, next)}
          >
            <i>{isOwn && <ChatIcon name="done" />}</i>
            <span>{text}</span>
            <b>
              {chosen.length}
              {voters > 0 &&
                ` · ${Math.round((chosen.length / voters) * 100)}%`}
            </b>
          </button>
        );
      })}
      <small>
        {pick(lang, `${voters} người đã chọn`, `Проголосовало: ${voters}`)}
        {multiple &&
          ` · ${pick(lang, "chọn được nhiều đáp án", "можно выбрать несколько")}`}
      </small>
    </fieldset>
  );
}

export function ArticleCard({ article }) {
  const { lang } = useTrainer();
  return (
    <Link className="social-article" href={`/blog/${article.slug}`}>
      <ChatIcon name="book" />
      <span>
        <small>
          {pick(lang, "Bài trên blog", "Статья блога")} · {article.level} ·{" "}
          {pick(lang, article.category, article.categoryRu)}
        </small>
        <strong>{pick(lang, article.title, article.titleRu)}</strong>
      </span>
      <ChatIcon name="next" />
    </Link>
  );
}

/** What a post says and shows, without what can be done with it. */
function PostBody({ post, isOpen }) {
  const { personOf } = useSocial();
  const { text, background, files } = post;
  const isLarge =
    !background && !files && !post.poll && !post.article && !post.shared;
  return (
    <>
      {text &&
        (background ? (
          <div className={`social-background is-${background}`}>
            <SocialText text={text} isOpen />
          </div>
        ) : (
          <SocialText
            text={text}
            isOpen={isOpen}
            className={
              isOnlyEmoji(text)
                ? "is-emoji"
                : isLarge && text.length <= SHORT && !text.includes("\n")
                  ? "is-large"
                  : ""
            }
          />
        ))}
      {text && <TextTools text={text} />}
      {text && /[\u0400-\u04FF]/.test(text) && (
        <div className="social-save-vocab">
          <SaveVocabButton
            word={text.replace(/\s+/g, " ").trim().slice(0, 120)}
            meaning=""
            source="social"
            compact
          />
        </div>
      )}
      {files && <SocialMedia files={files} by={personOf(post.by).username} />}
      {post.poll && <PostPoll post={post} />}
      {post.article && <ArticleCard article={post.article} />}
    </>
  );
}

/** The post that another one passes on. */
export function SharedPost({ post }) {
  const { lang } = useTrainer();
  if (!post)
    return (
      <div className="social-shared is-gone">
        <ChatIcon name="lock" />
        {pick(
          lang,
          "Bài viết gốc không còn, hoặc bạn không xem được.",
          "Исходная запись удалена или недоступна вам.",
        )}
      </div>
    );
  return (
    <div className="social-shared">
      <PostHead post={post} />
      <PostBody post={post} />
    </div>
  );
}

/** Copies the address of a place in the community. */
async function copyLink(place, { lang, notify }) {
  const link = new URL(socialPath(place), window.location.origin).href;
  try {
    await navigator.clipboard.writeText(link);
    notify(pick(lang, "Đã sao chép liên kết.", "Ссылка скопирована."));
  } catch {
    // Without HTTPS there is no clipboard.
    window.prompt(pick(lang, "Liên kết:", "Ссылка:"), link);
  }
}

function PostMenu({ post, onReport }) {
  const { lang, notify } = useTrainer();
  const {
    me,
    home,
    change,
    dropPost,
    patchPost,
    personOf,
    relate,
    setHidden,
    write,
  } = useSocial();
  const { id, by } = post;
  const isOwn = by === me;
  const author = personOf(by).username;
  async function set(action, name, value, said) {
    const answer = await change(action, { id, [name]: value });
    if (!answer) return;
    patchPost(id, () => ({
      [{ locked: "commentsOff" }[name] || name]: value,
    }));
    if (said) notify(said);
  }
  async function remove() {
    const isSure = window.confirm(
      isOwn
        ? pick(lang, "Xóa bài viết này?", "Удалить эту запись?")
        : pick(
            lang,
            `Gỡ bài viết của ${author} với mọi người? Tác giả sẽ nhận được thông báo.`,
            `Удалить запись для всех? Автор (${author}) получит уведомление.`,
          ),
    );
    if (isSure && (await change("delete", { id }))) dropPost(id);
  }
  async function hide() {
    if (await change("hide", { id, hidden: true }))
      setHidden((old) => ({ ...old, [id]: true }));
  }
  return (
    <ChatMenu
      className="chat-round"
      label={pick(
        lang,
        `Tùy chọn bài viết của ${author}`,
        `Действия с записью: ${author}`,
      )}
      items={[
        {
          icon: "save",
          text: post.saved
            ? pick(lang, "Bỏ lưu bài viết", "Убрать из сохранённых")
            : pick(lang, "Lưu bài viết", "Сохранить запись"),
          run: () => set("save", "saved", !post.saved),
        },
        isOwn && {
          icon: "edit",
          text: pick(lang, "Chỉnh sửa bài viết", "Изменить запись"),
          run: () => write({ post }),
        },
        isOwn && {
          icon: "pin",
          text: post.pinned
            ? pick(lang, "Bỏ ghim khỏi trang của tôi", "Открепить")
            : pick(lang, "Ghim lên đầu trang của tôi", "Закрепить у себя"),
          run: () =>
            set(
              "pin",
              "pinned",
              !post.pinned,
              pick(
                lang,
                post.pinned ? "Đã bỏ ghim." : "Đã ghim lên đầu trang của bạn.",
                post.pinned ? "Откреплено." : "Закреплено на вашей странице.",
              ),
            ),
        },
        isOwn && {
          icon: "comment",
          text: post.commentsOff
            ? pick(lang, "Bật bình luận", "Включить комментарии")
            : pick(lang, "Tắt bình luận", "Отключить комментарии"),
          run: () => set("lock-comments", "locked", !post.commentsOff),
        },
        {
          icon: post.quiet ? "bell" : "bellOff",
          text: post.quiet
            ? pick(lang, "Bật thông báo bài này", "Включить уведомления")
            : pick(lang, "Tắt thông báo bài này", "Отключить уведомления"),
          run: () => set("quiet", "quiet", !post.quiet),
        },
        {
          icon: "link",
          text: pick(lang, "Sao chép liên kết", "Скопировать ссылку"),
          run: () => copyLink({ post: id }, { lang, notify }),
        },
        !isOwn && {
          icon: "eyeOff",
          text: pick(lang, "Ẩn bài viết", "Скрыть запись"),
          run: hide,
        },
        !isOwn &&
          !home.me?.muted.includes(by) && {
            icon: "bellOff",
            text: pick(
              lang,
              `Bỏ theo dõi ${author}`,
              `Не показывать: ${author}`,
            ),
            hint: pick(
              lang,
              "Không thấy bài của người này trên bảng tin",
              "Записи не появятся в ленте",
            ),
            run: async () => {
              const answer = await relate("follow", {
                id: by,
                following: false,
              });
              if (answer)
                notify(
                  pick(
                    lang,
                    `Đã bỏ theo dõi ${author}.`,
                    `Записи скрыты: ${author}.`,
                  ),
                );
            },
          },
        !isOwn && {
          icon: "flag",
          text: pick(lang, "Báo cáo bài viết", "Пожаловаться"),
          run: onReport,
        },
        (isOwn || home.me?.moderator) && {
          icon: "clear",
          text: isOwn
            ? pick(lang, "Xóa bài viết", "Удалить запись")
            : pick(lang, "Gỡ bài viết (người quản lý)", "Удалить (модератор)"),
          danger: true,
          run: remove,
        },
      ]}
    />
  );
}

/** Reactions, comments and sharing, for people with an account. */
function PostActions({ post, onComment, onSend }) {
  const { lang, notify } = useTrainer();
  const { me, react, write } = useSocial();
  const { id } = post;
  const isShareable = post.audience !== "private";
  const text = pick(lang, "Chia sẻ", "Поделиться");
  return (
    <div className="social-actions">
      <LikeButton
        own={post.reactions[me]}
        onReact={(emoji) => react(id, emoji)}
        className="social-action"
      />
      <button type="button" className="social-action" onClick={onComment}>
        <ChatIcon name="comment" />
        <span>{pick(lang, "Bình luận", "Комментарий")}</span>
      </button>
      {isShareable && (
        <ChatMenu
          className="social-action"
          label={text}
          content={
            <>
              <ChatIcon name="share" />
              <span>{text}</span>
            </>
          }
          items={[
            {
              icon: "feed",
              text: pick(lang, "Chia sẻ lên trang của tôi", "На мою страницу"),
              hint: pick(lang, "Kèm vài lời của bạn", "Со своим комментарием"),
              run: () => write({ shared: post }),
            },
            onSend && {
              icon: "chat",
              text: pick(lang, "Gửi qua tin nhắn", "Отправить в чат"),
              hint: pick(lang, "Cho bạn bè hoặc nhóm", "Другу или группе"),
              run: onSend,
            },
            {
              icon: "link",
              text: pick(lang, "Sao chép liên kết", "Скопировать ссылку"),
              run: () => copyLink({ post: id }, { lang, notify }),
            },
          ]}
        />
      )}
    </div>
  );
}

/**
 * A post of the community. `isAlone` is for its own page, with the comments
 * open and `focus` naming one of them.
 */
export const PostCard = memo(function PostCard({ id, isAlone = false, focus }) {
  const { lang, user } = useTrainer();
  const { enabled: canChat } = useChat();
  const { posts, hidden, setHidden, change, personOf } = useSocial();
  // Whether comments are open, and whether that was to write one.
  const [comments, setComments] = useState(isAlone ? "read" : null);
  const [dialog, setDialog] = useState(null);
  const post = posts[id];
  if (!post) return null;
  if (hidden[id])
    return (
      <div className="social-card social-hidden" role="status">
        <ChatIcon name="eyeOff" />
        {pick(lang, "Đã ẩn bài viết.", "Запись скрыта.")}
        <button
          type="button"
          className="social-link"
          onClick={async () => {
            if (await change("hide", { id, hidden: false }))
              setHidden((old) => ({ ...old, [id]: false }));
          }}
        >
          {pick(lang, "Hoàn tác", "Вернуть")}
        </button>
      </div>
    );
  const isGuest = !user;
  const hasCounts =
    post.comments > 0 ||
    post.shares > 0 ||
    Object.keys(post.reactions).length > 0;
  return (
    <article
      className="social-card social-post"
      aria-label={pick(
        lang,
        `Bài viết của ${personOf(post.by).username}`,
        `Запись: ${personOf(post.by).username}`,
      )}
    >
      <PostHead post={post}>
        {!isGuest && (
          <PostMenu post={post} onReport={() => setDialog("report")} />
        )}
      </PostHead>
      <PostBody post={post} isOpen={isAlone} />
      {post.shared !== undefined && <SharedPost post={post.shared} />}
      {hasCounts && (
        <div className="social-counts">
          <ReactionCount reactions={post.reactions} />
          <span>
            {post.comments > 0 &&
              (isGuest ? (
                pick(
                  lang,
                  `${post.comments} bình luận`,
                  `Комментарии: ${post.comments}`,
                )
              ) : (
                <button
                  type="button"
                  className="social-link"
                  aria-expanded={!!comments}
                  onClick={() => setComments(comments ? null : "read")}
                >
                  {pick(
                    lang,
                    `${post.comments} bình luận`,
                    `Комментарии: ${post.comments}`,
                  )}
                </button>
              ))}
            {post.shares > 0 && (
              <span>
                {pick(
                  lang,
                  `${post.shares} lượt chia sẻ`,
                  `Репосты: ${post.shares}`,
                )}
              </span>
            )}
          </span>
        </div>
      )}
      {isGuest ? (
        <Link className="social-guest-actions" href="/login">
          {pick(
            lang,
            "Đăng nhập để thích và bình luận",
            "Войдите, чтобы оценить и прокомментировать",
          )}
        </Link>
      ) : (
        <PostActions
          post={post}
          onComment={() =>
            setComments(comments === "write" && !isAlone ? null : "write")
          }
          onSend={canChat ? () => setDialog("send") : null}
        />
      )}
      {comments && !isGuest && (
        <Comments post={post} focus={focus} isWriting={comments === "write"} />
      )}
      {dialog === "report" && (
        <ReportDialog post={id} onClose={() => setDialog(null)} />
      )}
      {dialog === "send" && (
        <SendDialog
          shared={{ kind: "post", id }}
          onClose={() => setDialog(null)}
        />
      )}
    </article>
  );
});
