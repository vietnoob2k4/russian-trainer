"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useSearchParams } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { registerFileQueries } from "@/lib/client/chat-media";
import { useChat } from "@/providers/chat-provider";
import { socialPath } from "@/lib/shared/social";

const SocialContext = createContext(null);
export const useSocial = () => useContext(SocialContext);

const PLACES = ["post", "comment", "user", "group", "tag", "find", "view"];
const MINUTE_MS = 60 * 1000;
const NO_HOME = {
  me: null,
  people: [],
  friends: [],
  incoming: [],
  outgoing: [],
  blocked: [],
  tags: [],
  reports: 0,
};

const byId = (rows) => Object.fromEntries(rows.map((row) => [row.id, row]));

/** `choices` after `id` chose something else, or nothing with null. */
function withChoice(choices, id, choice) {
  const { [id]: _, ...others } = choices;
  return choice?.length ? { ...others, [id]: choice } : others;
}

/**
 * What the community tab knows: people, posts and how the user stands to
 * others. Every list shows posts from here, so a change shows everywhere.
 * `articles` are those of the blog, which posts can point to.
 */
export function SocialProvider({ articles, children }) {
  const { user, profile, api, notify } = useTrainer();
  const chat = useChat();
  const { connections } = chat;
  const params = useSearchParams();
  const me = user?.id;
  const [people, setPeople] = useState({});
  const [posts, setPosts] = useState({});
  const [hidden, setHidden] = useState({});
  const [home, setHome] = useState(NO_HOME);
  const [stories, setStories] = useState([]);
  const [now, setNow] = useState(() => Date.now());
  // The open composer: what it starts with, or null.
  const [writing, setWriting] = useState(null);
  // Grows when the user goes to the place where they are: it loads again.
  const [visits, setVisits] = useState(0);
  const listeners = useRef(new Set());
  const known = useRef({});
  const draft = useRef(null);
  // For the way back: how far places were scrolled and what lists showed.
  const isBack = useRef(false);
  const scrolls = useRef(new Map());
  const lists = useRef(new Map());

  const address = params.toString();
  const place = useMemo(() => {
    const found = new URLSearchParams(address);
    return Object.fromEntries(
      PLACES.flatMap((key) => (found.get(key) ? [[key, found.get(key)]] : [])),
    );
  }, [address]);

  const shown = useRef(address);
  useLayoutEffect(() => {
    if (shown.current === address) return;
    shown.current = address;
    const top = (isBack.current && scrolls.current.get(address)) || 0;
    window.scrollTo({ top, behavior: "instant" });
    isBack.current = false;
  }, [address]);
  useEffect(() => {
    // `popstate` would come too late: the router, which listens to it since
    // before, has rendered the place by then. Browsers without `navigation`
    // show a place on the way back as if it were new.
    const { navigation } = window;
    const notice = ({ navigationType: type }) => {
      if (type === "push" || type === "traverse")
        isBack.current = type === "traverse";
    };
    navigation?.addEventListener("navigate", notice);
    return () => navigation?.removeEventListener("navigate", notice);
  }, []);

  const addPeople = useCallback((rows = []) => {
    if (!rows.length) return;
    known.current = { ...known.current };
    for (const row of rows)
      known.current[row.id] = { ...known.current[row.id], ...row };
    setPeople(known.current);
  }, []);
  const addPosts = useCallback(
    (rows) => setPosts((old) => ({ ...old, ...byId(rows) })),
    [],
  );

  /** Does something on the server; everyone it names becomes known. */
  const act = useCallback(
    async (action, body = {}) => {
      const answer = await api(`/api/social/${action}`, body);
      if (answer?.fileQueries)
        registerFileQueries("social", answer.fileQueries);
      addPeople(answer.people);
      return answer;
    },
    [addPeople, api],
  );
  /** The same, but says what went wrong and resolves to null then. */
  const change = useCallback(
    async (action, body) => {
      try {
        return await act(action, body);
      } catch (e) {
        notify(e.message);
        return null;
      }
    },
    [act, notify],
  );

  const patchPost = useCallback(
    (id, update) =>
      setPosts((old) =>
        old[id] ? { ...old, [id]: { ...old[id], ...update(old[id]) } } : old,
      ),
    [],
  );
  const dropPost = useCallback(
    (id) =>
      setPosts((old) =>
        Object.fromEntries(
          Object.entries(old)
            .filter(([key]) => key !== id)
            .map(([key, post]) =>
              post.shared?.id === id
                ? [key, { ...post, shared: null }]
                : [key, post],
            ),
        ),
      ),
    [],
  );
  const loadPost = useCallback(
    async (id) => {
      const { post } = await act("post", { id });
      addPosts([post]);
      return post;
    },
    [act, addPosts],
  );

  // Several things can ask for this at once: one more request is enough.
  const loading = useRef(false);
  const outdated = useRef(false);
  const refreshHome = useCallback(async () => {
    outdated.current = true;
    if (loading.current) return;
    loading.current = true;
    try {
      while (outdated.current) {
        outdated.current = false;
        setHome(await act("home"));
      }
    } catch {
      // The feed next to it says what is wrong.
    } finally {
      loading.current = false;
    }
  }, [act]);
  const refreshStories = useCallback(async () => {
    try {
      setStories((await act("stories")).stories);
    } catch {
      // The same.
    }
  }, [act]);

  const tell = useCallback((event) => {
    for (const listener of listeners.current) listener(event);
  }, []);
  const receive = useEffectEvent(({ type, ...event }) => {
    if (type !== "social") return;
    addPeople(event.people);
    switch (event.what) {
      case "changed": {
        // Blocked people stay unknown, and are not shown among the others.
        const isKnown = ([id]) => known.current[id];
        const only = (choices) =>
          Object.fromEntries(Object.entries(choices).filter(isKnown));
        const { poll, reactions, ...counts } = event.post;
        patchPost(counts.id, () => ({
          ...counts,
          reactions: only(reactions),
          ...(poll ? { poll: { ...poll, votes: only(poll.votes) } } : {}),
        }));
        break;
      }
      case "edited":
        if (posts[event.id]) loadPost(event.id).catch(() => dropPost(event.id));
        break;
      case "removed":
        dropPost(event.id);
        break;
      case "people":
        void refreshHome();
        break;
      case "stories":
        void refreshStories();
        break;
      default:
    }
    tell(event);
  });
  const { subscribe: listen } = chat;
  useEffect(() => {
    if (!me) return;
    return listen((event) => receive(event));
  }, [me, listen]);

  // Also after the connection was lost, when news may have been missed.
  useEffect(() => {
    if (!me) return;
    void refreshHome();
    void refreshStories();
  }, [me, connections, refreshHome, refreshStories]);
  useEffect(() => {
    const tick = () => {
      if (!document.hidden) setNow(Date.now());
    };
    const timer = setInterval(tick, MINUTE_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  const friendSet = useMemo(() => new Set(home.friends), [home.friends]);
  const incomingSet = useMemo(() => new Set(home.incoming), [home.incoming]);
  const outgoingSet = useMemo(() => new Set(home.outgoing), [home.outgoing]);
  const blockedSet = useMemo(() => new Set(home.blocked), [home.blocked]);

  const mentionable = useMemo(
    () =>
      Object.values(people)
        .filter(({ id }) => id !== me && !blockedSet.has(id))
        .sort(
          (a, b) =>
            Number(friendSet.has(b.id)) - Number(friendSet.has(a.id)) ||
            a.username.localeCompare(b.username),
        ),
    [people, me, blockedSet, friendSet],
  );

  const subscribe = useCallback((listener) => {
    listeners.current.add(listener);
    return () => listeners.current.delete(listener);
  }, []);

  const keepList = useCallback(
    (list) => lists.current.set(address, list),
    [address],
  );

  const value = useMemo(
    () => ({
      me,
      now,
      articles,
      home,
      people,
      posts,
      stories,
      hidden,
      setHidden,
      act,
      change,
      addPosts,
      patchPost,
      dropPost,
      loadPost,
      refreshHome,
      refreshStories,
      subscribe,
      tell,
      place,
      visit: `${address} ${visits}`,
      go(next = {}) {
        const path = socialPath(next);
        if (path === `/?${address}`) {
          setVisits((n) => n + 1);
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        scrolls.current.set(address, window.scrollY);
        isBack.current = false;
        window.history.pushState(null, "", path);
      },
      listBefore: () => (isBack.current ? lists.current.get(address) : null),
      keepList,
      personOf: (id) =>
        people[id] ||
        (id === me
          ? {
              ...user,
              avatar: profile?.avatarUrl,
              avatarFrame: profile?.avatarFrame,
            }
          : { id, username: "…", avatar: null }),
      relationTo(id) {
        if (id === me) return "self";
        if (friendSet.has(id)) return "friend";
        if (incomingSet.has(id)) return "incoming";
        if (outgoingSet.has(id)) return "outgoing";
        return blockedSet.has(id) ? "blocked" : "none";
      },
      mentionable,
      async relate(action, body) {
        const answer = await change(action, body);
        if (answer) await refreshHome();
        return answer;
      },
      async react(id, emoji) {
        const before = posts[id]?.reactions[me] || null;
        const choose = (choice) =>
          patchPost(id, (post) => ({
            reactions: withChoice(post.reactions, me, choice),
          }));
        choose(emoji);
        const answer = await change("react", { id, emoji });
        if (answer) patchPost(id, () => answer.post);
        else choose(before);
      },
      async vote(id, options) {
        const answer = await change("vote", { id, options });
        if (answer) patchPost(id, () => answer.post);
      },
      writing,
      write: setWriting,
      draft,
      contactOf: (id) =>
        chat.people?.find((contact) => contact.id === id && contact.canSend),
      openChat(id) {
        chat.setSelected(id);
        chat.setPanel("chat");
      },
    }),
    [
      me,
      now,
      articles,
      home,
      people,
      posts,
      stories,
      hidden,
      act,
      change,
      addPosts,
      patchPost,
      dropPost,
      loadPost,
      refreshHome,
      refreshStories,
      subscribe,
      tell,
      place,
      address,
      visits,
      keepList,
      user,
      profile?.avatarUrl,
      profile?.avatarFrame,
      friendSet,
      incomingSet,
      outgoingSet,
      blockedSet,
      mentionable,
      writing,
      draft,
      chat,
    ],
  );
  return (
    <SocialContext.Provider value={value}>{children}</SocialContext.Provider>
  );
}
