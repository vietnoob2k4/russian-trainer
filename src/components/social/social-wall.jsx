"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { ChatAvatar } from "@/components/chat/chat-avatar";
import { ChatDialog } from "@/components/chat/chat-dialog";
import { ChatIcon } from "@/components/chat/chat-icon";
import { ChatMenu } from "@/components/chat/chat-menu";
import { chatDay } from "@/lib/client/chat-dates";
import { postFileUrl } from "@/lib/client/chat-media";
import {
  chooseFiles,
  releaseFile,
  uploadAll,
} from "@/lib/client/social-upload";
import { pick } from "@/lib/shared/i18n";
import { roleName } from "@/lib/shared/permissions";
import { MAX_INTRO } from "@/lib/shared/social";
import { ComposerTrigger } from "./social-composer";
import { Feed, LoadError, Placeholder } from "./social-feed";
import { noteOf } from "./social-friends";
import {
  FriendButtons,
  MessageButton,
  Notice,
  PersonRow,
  PlaceLink,
} from "./social-parts";
import { useSocial } from "./social-provider";
import { SocialText } from "./social-text";

/** What the user says about themselves here, and who finds them. */
function EditDialog({ onSaved, onClose }) {
  const { lang } = useTrainer();
  const { home, act } = useSocial();
  const [intro, setIntro] = useState(home.me.intro);
  const [unlisted, setUnlisted] = useState(home.me.unlisted);
  // Undefined keeps the picture, null removes it.
  const [cover, setCover] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef(null);
  const shown =
    cover === undefined
      ? home.me.cover && postFileUrl(home.me.cover)
      : cover?.url;

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const files = cover ? await uploadAll([cover], { lang }) : [];
      await act("save-profile", {
        intro,
        unlisted,
        ...(cover === undefined ? {} : { cover: files[0] || null }),
      });
      await onSaved();
      if (cover) releaseFile(cover);
      onClose();
    } catch (e2) {
      setError(e2.message);
      setBusy(false);
    }
  }
  return (
    <ChatDialog
      title={pick(lang, "Chỉnh sửa trang của tôi", "Моя страница")}
      onClose={onClose}
      className="social-dialog"
    >
      <form className="chat-fields" onSubmit={save}>
        <div
          className="social-cover"
          style={shown ? { backgroundImage: `url("${shown}")` } : undefined}
        >
          <button
            type="button"
            className="social-button"
            onClick={() => input.current.click()}
          >
            <ChatIcon name="camera" />
            {pick(lang, "Đổi ảnh bìa", "Сменить обложку")}
          </button>
          {shown && (
            <button
              type="button"
              className="social-button"
              onClick={() => setCover(null)}
            >
              <ChatIcon name="clear" />
              {pick(lang, "Gỡ", "Убрать")}
            </button>
          )}
        </div>
        <label>
          {pick(lang, "Giới thiệu", "О себе")}
          <textarea
            rows={3}
            value={intro}
            maxLength={MAX_INTRO}
            onChange={(e) => setIntro(e.target.value)}
          />
        </label>
        <label className="is-check">
          <input
            type="checkbox"
            checked={unlisted}
            onChange={(e) => setUnlisted(e.target.checked)}
          />
          {pick(
            lang,
            "Không hiện tôi trong danh sách gợi ý kết bạn",
            "Не предлагать меня в друзья другим",
          )}
        </label>
        <p className="social-hint">
          {pick(
            lang,
            "Ảnh đại diện lấy từ trang Hồ sơ cá nhân. Email, số điện thoại và thông tin khác trong hồ sơ không hiện ở đây.",
            "Аватар берётся из личного профиля. Почта, телефон и другие данные профиля здесь не показываются.",
          )}
        </p>
        {error && (
          <p className="social-error" role="alert">
            {error}
          </p>
        )}
        <footer>
          <button className="chat-button is-main" disabled={busy}>
            {pick(lang, "Lưu", "Сохранить")}
          </button>
        </footer>
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const { chosen } = chooseFiles(e.target.files, lang);
            const image = chosen.find(({ kind }) => kind === "image");
            if (image) setCover(image);
            e.target.value = "";
          }}
        />
      </form>
    </ChatDialog>
  );
}

const confirmBlock = (name, lang) =>
  window.confirm(
    pick(
      lang,
      `Chặn ${name}? Hai người sẽ không thấy bài viết của nhau và không nhắn tin, gọi cho nhau được.`,
      `Заблокировать: ${name}? Вы не будете видеть записи друг друга, писать и звонить.`,
    ),
  );

/** All pictures that someone posted, as far as the reader may see them. */
function Photos({ id }) {
  const { lang } = useTrainer();
  const { act } = useSocial();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(
    async (before) => {
      setError("");
      try {
        const { posts, older } = await act("feed", {
          feed: "photos",
          id,
          before,
        });
        const files = posts.flatMap((post) =>
          post.files.map((file) => ({ ...file, post: post.id })),
        );
        setList((old) => ({
          files: before ? [...old.files, ...files] : files,
          older,
        }));
      } catch (e) {
        setError(e.message);
      }
    },
    [act, id],
  );
  useEffect(() => void load(), [load]);
  if (error)
    return <LoadError error={error} onRetry={() => load(list?.older)} />;
  if (!list) return <Placeholder />;
  if (!list.files.length)
    return (
      <Notice
        icon="image"
        title={pick(lang, "Chưa có ảnh nào", "Фотографий пока нет")}
      />
    );
  return (
    <div className="social-card">
      <div className="social-photos">
        {list.files.map((file, i) => (
          <PlaceLink
            key={file.id}
            to={{ post: file.post }}
            aria-label={pick(
              lang,
              `Mở bài viết của ảnh ${i + 1}`,
              `Открыть запись с фото ${i + 1}`,
            )}
          >
            {file.kind === "video" ? (
              <video
                src={`${postFileUrl(file.id)}#t=0.1`}
                preload="metadata"
                muted
                playsInline
                tabIndex={-1}
              />
            ) : (
              <img src={postFileUrl(file.id)} alt="" loading="lazy" />
            )}
          </PlaceLink>
        ))}
      </div>
      {list.older && (
        <button
          type="button"
          className="social-button social-older"
          onClick={() => load(list.older)}
        >
          {pick(lang, "Xem thêm", "Показать ещё")}
        </button>
      )}
    </div>
  );
}

/** The page of one person. */
export function Wall({ id }) {
  const { lang, user } = useTrainer();
  const { act, me, home, relate, relationTo, refreshHome, personOf } =
    useSocial();
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("posts");
  const [isEditing, setEditing] = useState(false);
  const relation = relationTo(id);
  const isOwn = id === me;

  const load = useCallback(async () => {
    try {
      setProfile((await act("profile", { id })).profile);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, [act, id]);
  // Friends see more, so the page changes with how the two stand.
  useEffect(() => void load(), [load, relation]);

  if (relation === "blocked")
    return (
      <Notice
        icon="block"
        title={pick(
          lang,
          `Bạn đã chặn ${personOf(id).username}`,
          `Вы заблокировали: ${personOf(id).username}`,
        )}
      >
        <button
          type="button"
          className="social-button"
          onClick={() => relate("block", { id, blocked: false })}
        >
          {pick(lang, "Bỏ chặn", "Разблокировать")}
        </button>
      </Notice>
    );
  if (error) return <LoadError error={error} onRetry={load} />;
  if (!profile) return <Placeholder />;
  const { username, intro, cover, joinedAt, posts, friends } = profile;
  const isMuted = home.me?.muted.includes(id);
  const tabs = [
    ["posts", pick(lang, "Bài viết", "Записи"), posts],
    ["photos", pick(lang, "Ảnh", "Фото")],
    user && ["friends", pick(lang, "Bạn bè", "Друзья"), friends.length],
  ].filter(Boolean);
  return (
    <>
      <section className="social-card social-wall" aria-label={username}>
        <div
          className="social-cover"
          style={
            cover
              ? { backgroundImage: `url("${postFileUrl(cover)}")` }
              : undefined
          }
        />
        <div className="social-wall-head">
          <ChatAvatar person={{ ...profile, kind: "person" }} />
          <div>
            <h1>{username}</h1>
            <p>
              {[
                (profile.roles || [])
                  .map((role) => roleName(role, lang))
                  .join(", "),
                !isOwn && user && noteOf({ mutual: personOf(id).mutual }, lang),
                joinedAt &&
                  pick(
                    lang,
                    `Tham gia ${chatDay(joinedAt, lang)}`,
                    `Здесь с ${chatDay(joinedAt, lang)}`,
                  ),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          {user && (
            <div className="social-buttons">
              {isOwn ? (
                <button
                  type="button"
                  className="social-button"
                  disabled={!home.me}
                  onClick={() => setEditing(true)}
                >
                  <ChatIcon name="edit" />
                  {pick(lang, "Chỉnh sửa trang", "Изменить")}
                </button>
              ) : (
                <>
                  <FriendButtons id={id} />
                  <MessageButton id={id} isMain />
                  <ChatMenu
                    className="chat-round"
                    label={pick(
                      lang,
                      `Tùy chọn cho ${username}`,
                      `Действия: ${username}`,
                    )}
                    items={[
                      {
                        icon: isMuted ? "eye" : "eyeOff",
                        text: isMuted
                          ? pick(lang, "Theo dõi lại", "Показывать записи")
                          : pick(lang, "Bỏ theo dõi", "Не показывать записи"),
                        run: () => relate("follow", { id, following: isMuted }),
                      },
                      {
                        icon: "block",
                        text: pick(lang, "Chặn", "Заблокировать"),
                        danger: true,
                        run: () =>
                          confirmBlock(username, lang) &&
                          relate("block", { id, blocked: true }),
                      },
                    ]}
                  />
                </>
              )}
            </div>
          )}
        </div>
        {intro ? (
          <SocialText text={intro} isOpen className="social-intro" />
        ) : (
          isOwn && (
            <button
              type="button"
              className="social-link social-intro"
              onClick={() => setEditing(true)}
            >
              {pick(
                lang,
                "Thêm vài dòng giới thiệu về bạn",
                "Расскажите немного о себе",
              )}
            </button>
          )
        )}
        <div className="social-tabs" role="tablist">
          {tabs.map(([key, name, count]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
            >
              {name} {count > 0 && <small>{count}</small>}
            </button>
          ))}
        </div>
      </section>
      {tab === "posts" && (
        <>
          {isOwn && <ComposerTrigger />}
          <Feed
            key={relation}
            feed="user"
            id={id}
            empty={
              <Notice
                icon="feed"
                title={
                  isOwn
                    ? pick(
                        lang,
                        "Bạn chưa đăng bài nào",
                        "У вас пока нет записей",
                      )
                    : pick(
                        lang,
                        "Chưa có bài viết nào bạn xem được",
                        "Доступных вам записей пока нет",
                      )
                }
              />
            }
          />
        </>
      )}
      {tab === "photos" && <Photos id={id} />}
      {tab === "friends" &&
        (friends.length ? (
          <div className="social-card">
            <ul className="social-people">
              {friends.map((friend) => (
                <PersonRow
                  key={friend}
                  id={friend}
                  note={noteOf(personOf(friend), lang)}
                >
                  <span className="social-buttons">
                    <FriendButtons id={friend} />
                  </span>
                </PersonRow>
              ))}
            </ul>
          </div>
        ) : (
          <Notice
            icon="friends"
            title={pick(lang, "Chưa có bạn bè nào", "Друзей пока нет")}
          />
        ))}
      {isEditing && (
        <EditDialog
          onSaved={() => Promise.all([load(), refreshHome()])}
          onClose={() => setEditing(false)}
        />
      )}
    </>
  );
}
