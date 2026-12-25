"use client";

import "@/styles/chat-thread.css";
import "@/styles/social.css";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { ChatAvatar } from "@/components/chat/chat-avatar";
import { ChatIcon } from "@/components/chat/chat-icon";
import { titleOf } from "@/lib/client/chat-names";
import { pick } from "@/lib/shared/i18n";
import { fold } from "@/lib/shared/text-match";
import { Composer, ComposerTrigger } from "./social-composer";
import { Feed, LoadError, Placeholder } from "./social-feed";
import { Friends, noteOf } from "./social-friends";
import { FriendButtons, Notice, PersonRow, PlaceLink } from "./social-parts";
import { PostCard } from "./social-post";
import { SocialProvider, useSocial } from "./social-provider";
import { Reports } from "./social-reports";
import { SocialMenu, SocialSide } from "./social-side";
import { Stories } from "./social-stories";
import { Wall } from "./social-wall";

const MAX_PEOPLE = 6;

function Title({ icon, title, children }) {
  return (
    <div className="social-card social-title">
      {icon}
      <h1>{title}</h1>
      {children}
    </div>
  );
}

/** What visitors without an account can do about that. */
function Welcome() {
  const { lang } = useTrainer();
  return (
    <section className="social-card social-welcome">
      <h1>{pick(lang, "Cộng đồng Russo", "Сообщество Russo")}</h1>
      <p>
        {pick(
          lang,
          "Nơi người học tiếng Nga chia sẻ bài viết, ảnh và câu hỏi. Bạn đang xem các bài công khai; đăng nhập để đăng bài, bình luận, kết bạn và nhắn tin.",
          "Здесь изучающие русский делятся записями, фото и вопросами. Вы видите открытые записи; войдите, чтобы публиковать, комментировать, дружить и переписываться.",
        )}
      </p>
      <Link className="social-button is-main" href="/login">
        {pick(lang, "Đăng nhập", "Войти")}
      </Link>
    </section>
  );
}

function Home() {
  const { lang, user } = useTrainer();
  const { place } = useSocial();
  const isCircle = place.view === "circle";
  if (!user)
    return (
      <>
        <Welcome />
        <Feed
          feed="all"
          empty={
            <Notice
              icon="feed"
              title={pick(
                lang,
                "Chưa có bài viết công khai nào",
                "Открытых записей пока нет",
              )}
            />
          }
        />
      </>
    );
  return (
    <>
      <h1 className="sr-only">
        {pick(lang, "Cộng đồng Russo", "Сообщество Russo")}
      </h1>
      <Stories />
      <ComposerTrigger />
      <nav
        className="social-chips"
        aria-label={pick(lang, "Lọc bảng tin", "Фильтр ленты")}
      >
        <PlaceLink to={{}} aria-current={isCircle ? undefined : "page"}>
          {pick(lang, "Tất cả", "Все")}
        </PlaceLink>
        <PlaceLink
          to={{ view: "circle" }}
          aria-current={isCircle ? "page" : undefined}
        >
          {pick(lang, "Bạn bè", "Друзья")}
        </PlaceLink>
      </nav>
      <Feed
        feed={isCircle ? "friends" : "all"}
        empty={
          isCircle ? (
            <Notice
              icon="friends"
              title={pick(
                lang,
                "Bạn bè chưa đăng bài nào",
                "Друзья пока ничего не написали",
              )}
            >
              <PlaceLink className="social-button" to={{ view: "friends" }}>
                {pick(lang, "Tìm bạn bè", "Найти друзей")}
              </PlaceLink>
            </Notice>
          ) : (
            <Notice
              icon="feed"
              title={pick(lang, "Bảng tin còn trống", "В ленте пока пусто")}
            >
              <p>
                {pick(
                  lang,
                  "Hãy là người đầu tiên chia sẻ điều gì đó hôm nay!",
                  "Поделитесь чем-нибудь первым!",
                )}
              </p>
            </Notice>
          )
        }
      />
    </>
  );
}

/** One post on its own, where links and notifications lead. */
function SinglePost({ id, focus }) {
  const { lang } = useTrainer();
  const { loadPost, posts } = useSocial();
  const [state, setState] = useState({ isLoaded: false, error: "" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let isOver = false;
    loadPost(id).then(
      () => !isOver && setState({ isLoaded: true, error: "" }),
      (e) => !isOver && setState({ isLoaded: false, error: e.message }),
    );
    return () => {
      isOver = true;
    };
  }, [id, loadPost, attempt]);
  const back = (
    <PlaceLink to={{}} className="social-link social-back">
      <ChatIcon name="previous" />
      {pick(lang, "Về bảng tin", "К ленте")}
    </PlaceLink>
  );
  if (state.error)
    return (
      <>
        {back}
        <LoadError
          error={state.error}
          onRetry={() => setAttempt((n) => n + 1)}
        />
      </>
    );
  if (posts[id])
    return (
      <>
        {back}
        <PostCard id={id} isAlone focus={focus} />
      </>
    );
  return state.isLoaded ? (
    <>
      {back}
      <Notice
        icon="clear"
        title={pick(lang, "Bài viết đã bị xóa", "Запись удалена")}
      />
    </>
  ) : (
    <Placeholder />
  );
}

function Found({ query }) {
  const { lang, user } = useTrainer();
  const { home, personOf, me } = useSocial();
  const wanted = fold(query);
  const people = home.people
    .filter(({ username }) => wanted && fold(username).includes(wanted))
    .slice(0, MAX_PEOPLE);
  return (
    <>
      <Title
        icon={<ChatIcon name="search" />}
        title={pick(lang, `Kết quả cho “${query}”`, `Поиск: «${query}»`)}
      />
      {user && people.length > 0 && (
        <section className="social-card social-group">
          <h2>{pick(lang, "Mọi người", "Люди")}</h2>
          <ul className="social-people">
            {people.map(({ id }) => (
              <PersonRow key={id} id={id} note={noteOf(personOf(id), lang)}>
                <span className="social-buttons">
                  {id !== me && <FriendButtons id={id} />}
                </span>
              </PersonRow>
            ))}
          </ul>
        </section>
      )}
      <Feed
        feed="find"
        id={query}
        empty={
          <Notice
            icon="search"
            title={pick(
              lang,
              "Không có bài viết nào phù hợp",
              "Записей не найдено",
            )}
          />
        }
      />
    </>
  );
}

/** What was posted for a group of the chat. */
function GroupWall({ id }) {
  const { lang } = useTrainer();
  const { people } = useChat();
  const { openChat } = useSocial();
  const group = people?.find((person) => person.id === id);
  if (!people) return <Placeholder />;
  if (!group)
    return (
      <Notice
        icon="lock"
        title={pick(
          lang,
          "Bạn không ở trong nhóm này",
          "Вы не состоите в этой группе",
        )}
      />
    );
  return (
    <>
      <Title
        icon={<ChatAvatar person={{ ...group, online: false }} />}
        title={titleOf(group)}
      >
        <small>
          {pick(
            lang,
            `${group.members.length} thành viên`,
            `Участников: ${group.members.length}`,
          )}
        </small>
        <button
          type="button"
          className="social-button is-main"
          onClick={() => openChat(id)}
        >
          <ChatIcon name="chat" />
          {pick(lang, "Mở nhóm chat", "Открыть чат")}
        </button>
      </Title>
      {group.canSend && <ComposerTrigger groupId={id} />}
      <Feed
        feed="group"
        id={id}
        empty={
          <Notice
            icon="feed"
            title={pick(
              lang,
              "Nhóm chưa có bài viết nào",
              "В группе пока нет записей",
            )}
          >
            <p>
              {pick(
                lang,
                "Bài viết ở đây chỉ thành viên của nhóm chat xem được.",
                "Записи здесь видят только участники группы чата.",
              )}
            </p>
          </Notice>
        }
      />
    </>
  );
}

function Page() {
  const { lang, user } = useTrainer();
  const { place, home } = useSocial();
  if (place.post) return <SinglePost id={place.post} focus={place.comment} />;
  if (place.user) return <Wall id={place.user} />;
  if (place.find) return <Found query={place.find} />;
  if (place.tag)
    return (
      <>
        <Title icon={<ChatIcon name="hash" />} title={`#${place.tag}`} />
        <Feed
          feed="tag"
          id={place.tag}
          empty={
            <Notice
              icon="hash"
              title={pick(
                lang,
                "Chưa có bài viết nào với thẻ này",
                "Записей с этим тегом нет",
              )}
            />
          }
        />
      </>
    );
  if (!user) return <Home />;
  if (place.group) return <GroupWall id={place.group} />;
  if (place.view === "friends") return <Friends />;
  if (place.view === "saved")
    return (
      <>
        <Title
          icon={<ChatIcon name="save" />}
          title={pick(lang, "Bài viết đã lưu", "Сохранённые записи")}
        />
        <Feed
          feed="saved"
          empty={
            <Notice
              icon="save"
              title={pick(
                lang,
                "Bạn chưa lưu bài viết nào",
                "Вы пока ничего не сохранили",
              )}
            />
          }
        />
      </>
    );
  if (place.view === "reports" && !home.me) return <Placeholder />;
  if (place.view === "reports" && home.me.moderator)
    return (
      <>
        <Title
          icon={<ChatIcon name="flag" />}
          title={pick(lang, "Nội dung bị báo cáo", "Жалобы")}
        />
        <Reports />
      </>
    );
  return <Home />;
}

/** Opens the composer for `/?tab=community&share=<article>`. */
function ShareArticle() {
  const { user } = useTrainer();
  const { articles, write } = useSocial();
  const slug = useSearchParams().get("share");
  useEffect(() => {
    if (!slug) return;
    const article = articles.find((other) => other.slug === slug);
    if (article && user) write({ article });
    // Loading the page again must not open it once more.
    window.history.replaceState(null, "", "/?tab=community");
  }, [articles, slug, user, write]);
  return null;
}

function Frame({ tabs }) {
  const { user } = useTrainer();
  const { visit } = useSocial();
  return (
    <div className="social-frame">
      <SocialMenu />
      <main className="social-main" id="main" tabIndex={-1}>
        {tabs}
        <div key={visit} className="social-page">
          <Page />
        </div>
      </main>
      {user && <SocialSide />}
      {user && <Composer />}
      <ShareArticle />
    </div>
  );
}

/**
 * The community tab of the blog. `tabs` are the tabs of the blog for small
 * screens and `articles` what a post can point to.
 */
export function SocialScreen({ tabs, articles }) {
  const { status, user } = useTrainer();
  if (!status)
    return (
      <div className="social-frame">
        <main className="social-main" id="main" tabIndex={-1}>
          {tabs}
          <Placeholder />
        </main>
      </div>
    );
  return (
    // Another account starts anew.
    <SocialProvider key={user?.id || "visitor"} articles={articles}>
      <Frame tabs={tabs} />
    </SocialProvider>
  );
}
