"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { ChatIcon } from "@/components/chat/chat-icon";
import { pick } from "@/lib/shared/i18n";
import { Notice } from "./social-parts";
import { PostCard } from "./social-post";
import { useSocial } from "./social-provider";

/** Grey cards in the place of posts that are on their way. */
export function Placeholder() {
  const { lang } = useTrainer();
  return (
    <div role="status" aria-label={pick(lang, "Đang tải…", "Загрузка…")}>
      {[0, 1].map((key) => (
        <div key={key} className="social-card social-placeholder">
          <i />
          <i />
          <i />
        </div>
      ))}
    </div>
  );
}

export function LoadError({ error, onRetry }) {
  const { lang } = useTrainer();
  return (
    <Notice icon="info" title={error}>
      <button type="button" className="social-button" onClick={onRetry}>
        <ChatIcon name="turn" />
        {pick(lang, "Thử lại", "Повторить")}
      </button>
    </Notice>
  );
}

/**
 * Posts, the newest first, with more of them on the way down. `feed` and `id`
 * are those of the API; `empty` is shown when there are none.
 */
export function Feed({ feed, id, empty }) {
  const { lang } = useTrainer();
  const {
    act,
    addPosts,
    home,
    keepList,
    listBefore,
    me,
    posts,
    relationTo,
    subscribe,
  } = useSocial();
  // Ids of the posts and where to go on; null until they are there.
  const [list, setList] = useState(listBefore);
  const [error, setError] = useState("");
  // New posts that wait to be asked for, instead of pushing the others down.
  const [fresh, setFresh] = useState(0);
  const end = useRef(null);
  const loading = useRef(false);

  const load = useCallback(
    async (before) => {
      if (loading.current) return;
      loading.current = true;
      setError("");
      try {
        const answer = await act("feed", { feed, id, before });
        addPosts(answer.posts);
        const ids = answer.posts.map((post) => post.id);
        setList((old) => ({
          ids: before ? [...new Set([...old.ids, ...ids])] : ids,
          older: answer.older,
        }));
        if (!before) setFresh(0);
      } catch (e) {
        setError(e.message);
      } finally {
        loading.current = false;
      }
    },
    [act, addPosts, feed, id],
  );

  const start = useEffectEvent(() => !list && load());
  useEffect(() => void start(), []);
  useEffect(() => {
    if (list) keepList(list);
  }, [keepList, list]);

  const isFor = ({ by, groupId }) =>
    feed === "all"
      ? !home.me?.muted.includes(by)
      : feed === "friends"
        ? relationTo(by) === "friend"
        : feed === "user"
          ? by === id
          : feed === "group" && groupId === id;
  const receive = useEffectEvent((event) => {
    if (event.what === "published" && isFor(event.post))
      setList((old) => old && { ...old, ids: [event.post.id, ...old.ids] });
    if (event.what === "post" && event.by !== me && isFor(event))
      setFresh((count) => count + 1);
  });
  useEffect(() => subscribe((event) => receive(event)), [subscribe]);

  const older = !error && list?.older;
  useEffect(() => {
    if (!older) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && load(older),
      { rootMargin: "900px" },
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [load, older]);

  if (!list)
    return error ? (
      <LoadError error={error} onRetry={() => load()} />
    ) : (
      <Placeholder />
    );
  const shown = list.ids.filter((postId) => posts[postId]);
  return (
    <>
      {fresh > 0 && (
        <button
          type="button"
          className="social-fresh"
          onClick={() => {
            window.scrollTo({ top: 0, behavior: "smooth" });
            void load();
          }}
        >
          <ChatIcon name="turn" />
          {pick(lang, `Xem ${fresh} bài viết mới`, `Новые записи: ${fresh}`)}
        </button>
      )}
      <div
        role="feed"
        className="social-feed"
        aria-label={pick(lang, "Bài viết", "Записи")}
      >
        {shown.map((postId) => (
          <PostCard key={postId} id={postId} />
        ))}
      </div>
      {!shown.length && !older && empty}
      {error && <LoadError error={error} onRetry={() => load(list.older)} />}
      {older && (
        <button
          ref={end}
          type="button"
          className="social-button social-older"
          onClick={() => load(older)}
        >
          {pick(lang, "Xem bài cũ hơn", "Показать ещё")}
        </button>
      )}
    </>
  );
}
