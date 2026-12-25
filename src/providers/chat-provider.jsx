"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { NOTIFICATIONS_EVENT } from "@/lib/client/constants";
import {
  playMessage,
  readAlerts,
  saveAlerts,
  showNotification,
} from "@/lib/client/chat-alerts";
import {
  isMuted,
  lineOf,
  titleOf,
  withoutExpiredLines,
} from "@/lib/client/chat-names";
import { useOutbox } from "@/lib/client/use-outbox";
import { summaryOf } from "@/lib/shared/chat";

const ChatContext = createContext(null);
const RETRY_MS = 10000;
// Typing is announced every few seconds, and forgotten without news.
const TYPING_MS = 6000;
// Long enough for another tab or device to say that it is already read.
const ALERT_AFTER_MS = 900;
// After this time out of view, a phone may have lost events unnoticed.
const AWAY_MS = 20000;
// Changes that only concern the open conversation or nobody's list.
const PASSING = new Set(["typing", "signal", "notification", "seen", "social"]);

export function useChat() {
  return useContext(ChatContext);
}

/** Names this tab on the server. Every load is a new one: calls end with it. */
const newClientId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

/** Keeps the list of conversations and the live connection. */
export function ChatProvider({ children }) {
  const { user, lang, api, can, navigate, notify } = useTrainer();
  const pathname = usePathname();
  const enabled = can("CHAT_USE");
  const userId = user?.id;
  const [client] = useState(newClientId);
  const [people, setPeople] = useState(null);
  const [invisible, setInvisible] = useState(false);
  const [error, setError] = useState("");
  // Grows with every (re)connection, when messages may have been missed.
  const [connections, setConnections] = useState(0);
  const [visible, setVisible] = useState(true);
  const [typing, setTyping] = useState({});
  const [alerts, setAlerts] = useState(() => readAlerts());
  const [attachment, setAttachment] = useState(null);
  // The open conversation, shared by the chat page and the floating chat, and
  // the message in it to go to.
  const [selected, setSelected] = useState(null);
  const [target, setTarget] = useState(null);
  // The open floating panel: "chat", "assistant" or null. One at a time.
  const [panel, setPanel] = useState(null);
  const listeners = useRef(new Set());
  const active = useRef(null);
  const live = useRef(null);
  const drafts = useRef(new Map());

  // An event that arrives while the list is loading may be newer than the list,
  // so the list is then loaded once more instead of overwriting the event.
  const loading = useRef(false);
  const outdated = useRef(false);
  const refresh = useCallback(async () => {
    outdated.current = true;
    if (loading.current) return;
    loading.current = true;
    try {
      while (outdated.current) {
        outdated.current = false;
        const next = await api("/api/chat/people", {});
        setPeople((old) => {
          if (!old) return next.people;
          const prevById = new Map(old.map((p) => [p.id, p]));
          let changed = old.length !== next.people.length;
          const merged = next.people.map((item, idx) => {
            const prev = prevById.get(item.id);
            if (prev && JSON.stringify(prev) === JSON.stringify(item)) {
              if (old[idx]?.id !== item.id) changed = true;
              return prev;
            }
            changed = true;
            return item;
          });
          return changed ? merged : old;
        });
        setInvisible(next.me.invisible);
      }
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      loading.current = false;
    }
  }, [api]);

  const refreshTimer = useRef(null);
  const scheduleRefresh = useCallback(() => {
    if (refreshTimer.current) return;
    refreshTimer.current = setTimeout(() => {
      refreshTimer.current = null;
      void refresh();
    }, 150);
  }, [refresh]);

  const act = useCallback(
    (action, body) => api(`/api/chat/${action}`, body),
    [api],
  );
  /** Changes something and says so if that fails; resolves to null then. */
  const change = useCallback(
    async (action, body) => {
      try {
        const answer = await act(action, body);
        // Otherwise the server tells every tab what is new.
        if (!live.current?.connected) void refresh();
        return answer;
      } catch (e) {
        notify(e.message);
        return null;
      }
    },
    [act, notify, refresh],
  );

  const patch = useCallback(
    (id, update) =>
      setPeople((old) =>
        old?.map((person) =>
          person.id === id ? { ...person, ...update(person) } : person,
        ),
      ),
    [],
  );
  const patchConversation = useCallback(
    (id, update) =>
      patch(id, ({ conversation }) => ({ conversation: update(conversation) })),
    [patch],
  );

  const markRead = useCallback(
    (id) => {
      patchConversation(id, (c) => c && { ...c, unread: 0 });
      api("/api/chat/read", { with: id }).catch(() => {});
    },
    [api, patchConversation],
  );

  const tell = useCallback((event) => {
    for (const listener of listeners.current) listener(event);
  }, []);

  const setTypingUntil = useCallback((id, by, until) => {
    setTyping((old) => ({ ...old, [id]: { ...old[id], [by]: until } }));
  }, []);

  /** A new message, from the live connection or as the answer to sending it. */
  const applyMessage = useCallback(
    (id, message) => {
      const { from, event, call, createdAt } = message;
      const isNews = from !== userId && !event && !call;
      const isReading = active.current === id && !document.hidden;
      patch(id, ({ conversation: c }) => ({
        archived: false,
        conversation:
          c && message.id < c.lastMessage.id
            ? c
            : {
                lastMessage: summaryOf(message),
                updatedAt: createdAt,
                unread: (c?.unread || 0) + (isNews && !isReading ? 1 : 0),
                seen: { ...c?.seen, [from]: message.id },
              },
      }));
      if (isNews && isReading) markRead(id);
      if (from !== userId) setTypingUntil(id, from, 0);
      tell({ type: "message", with: id, message });
    },
    [markRead, patch, setTypingUntil, tell, userId],
  );

  const outbox = useOutbox({ act, lang, onSent: applyMessage });

  const openChat = useCallback((id, messageId = null) => {
    setSelected(id);
    setTarget(messageId && { with: id, id: messageId });
  }, []);

  const alertAbout = useEffectEvent((id, message) => {
    const person = people?.find((other) => other.id === id);
    if (!person?.conversation?.unread || isMuted(person)) return;
    if (alerts.sound) playMessage();
    if (!alerts.desktop || !document.hidden) return;
    showNotification(titleOf(person), {
      body: lineOf(person, summaryOf(message), userId, lang),
      tag: message.id,
      onClick() {
        openChat(id);
        if (pathname !== "/messages") setPanel("chat");
      },
    });
  });

  const receive = useEffectEvent((type, payload) => {
    const { with: id } = payload || {};
    if (!PASSING.has(type)) outdated.current = true;
    switch (type) {
      case "message": {
        const { message } = payload;
        const isSeen = active.current === id && !document.hidden;
        if (message.from === userId && outbox.hold(id, message)) break;
        applyMessage(id, message);
        if (!people?.some((person) => person.id === id)) void refresh();
        if (message.from !== userId && !message.event && !message.call)
          if (!isSeen)
            setTimeout(() => alertAbout(id, message), ALERT_AFTER_MS);
        break;
      }
      case "update": {
        const { message } = payload;
        patchConversation(id, (c) =>
          c?.lastMessage.id === message.id && c.lastMessage.kind !== "hidden"
            ? { ...c, lastMessage: summaryOf(message) }
            : c,
        );
        tell({ type, with: id, message });
        break;
      }
      case "removed":
        patchConversation(id, (c) =>
          c?.lastMessage.id === payload.id
            ? {
                ...c,
                lastMessage: { ...c.lastMessage, kind: "hidden", text: "" },
              }
            : c,
        );
        tell({ type, with: id, id: payload.id });
        break;
      case "read":
        patchConversation(id, (c) => c && { ...c, unread: 0 });
        break;
      case "seen":
        patchConversation(
          id,
          (c) => c && { ...c, seen: { ...c.seen, [payload.by]: payload.id } },
        );
        break;
      case "typing":
        setTypingUntil(id, payload.by, Date.now() + TYPING_MS);
        break;
      case "presence":
        setPeople((old) => old?.map((person) => withPresence(person, payload)));
        break;
      case "call":
        patch(id, () => ({ call: payload.call }));
        tell({ type, with: id, call: payload.call });
        if (!people?.some((person) => person.id === id)) void refresh();
        break;
      case "signal":
        tell({ type, from: payload.from, data: payload.data });
        break;
      case "people":
        scheduleRefresh();
        break;
      case "notification":
        // The bell of the top bar listens; it is not on every page.
        window.dispatchEvent(new Event(NOTIFICATIONS_EVENT));
        break;
      case "social":
        // The community listens, while it is open.
        tell({ type, ...payload });
        break;
      default:
    }
  });

  useEffect(() => {
    if (!enabled || !userId) return;
    let retry;
    let socket;
    let dead = false;
    let hiddenSince = document.hidden ? Date.now() : 0;
    const follow = () => {
      setVisible(!document.hidden);
      if (socket?.connected) socket.emit("visible", !document.hidden);
      if (document.hidden) hiddenSince = Date.now();
      else if (Date.now() - hiddenSince > AWAY_MS) {
        setConnections((n) => n + 1);
        void refresh();
      }
    };
    setVisible(!document.hidden);
    document.addEventListener("visibilitychange", follow);

    import("socket.io-client").then(({ io }) => {
      if (dead) return;
      socket = io({
        autoConnect: false,
        forceNew: true,
        transports: ["websocket", "polling"],
        tryAllTransports: true,
        reconnectionDelayMax: RETRY_MS,
        auth: (set) => set({ client, hidden: document.hidden }),
      });
      live.current = socket;
      // Lost connections come back by themselves, but not ones that the server
      // refused or ended. Asking for the list also finds out whether the session
      // is over, and keeps it usable while there is no live connection.
      const recover = () => {
        void refresh();
        clearTimeout(retry);
        if (!socket.active)
          retry = setTimeout(() => socket.connect(), RETRY_MS);
      };
      socket.on("connect", () => {
        window.__russoSocketConnected = true;
        window.dispatchEvent(
          new CustomEvent("russo:socket-state", { detail: true }),
        );
        setConnections((n) => n + 1);
        void refresh();
      });
      socket.on("connect_error", recover);
      socket.on("disconnect", (reason) => {
        window.__russoSocketConnected = false;
        window.dispatchEvent(
          new CustomEvent("russo:socket-state", { detail: false }),
        );
        if (reason === "io server disconnect") recover();
      });
      socket.onAny((type, payload) => receive(type, payload));
      socket.connect();
    });

    return () => {
      dead = true;
      window.__russoSocketConnected = false;
      window.dispatchEvent(
        new CustomEvent("russo:socket-state", { detail: false }),
      );
      document.removeEventListener("visibilitychange", follow);
      clearTimeout(retry);
      clearTimeout(refreshTimer.current);
      refreshTimer.current = null;
      socket?.disconnect();
      live.current = null;
      setPeople(null);
      setSelected(null);
      setAttachment(null);
      drafts.current.clear();
    };
  }, [enabled, userId, client, refresh]);

  // Messages that delete themselves leave the list on time, too.
  useEffect(() => {
    if (!people) return;
    const { people: now, next } = withoutExpiredLines(people, Date.now());
    if (now !== people) return setPeople(now);
    if (next === Infinity) return;
    const wait = Math.min(next - Date.now(), 2 ** 31 - 1);
    const timer = setTimeout(() => setPeople((old) => old && [...old]), wait);
    return () => clearTimeout(timer);
  }, [people]);

  // Typing ends by itself when nothing more is heard.
  useEffect(() => {
    const times = Object.values(typing).flatMap(Object.values).filter(Boolean);
    if (!times.length) return;
    const timer = setTimeout(
      () => setTyping((old) => withoutPast(old, Date.now())),
      Math.max(0, Math.min(...times) - Date.now()) + 20,
    );
    return () => clearTimeout(timer);
  }, [typing]);

  const unread = (people || []).reduce(
    (sum, person) =>
      sum + (isMuted(person) ? 0 : person.conversation?.unread || 0),
    0,
  );
  useEffect(() => {
    const plain = document.title.replace(/^\(\d+\+?\) /, "");
    document.title = unread
      ? `(${unread > 99 ? "99+" : unread}) ${plain}`
      : plain;
  }, [unread, pathname]);

  const subscribe = useCallback((listener) => {
    listeners.current.add(listener);
    return () => listeners.current.delete(listener);
  }, []);
  const setActive = useCallback((id) => {
    active.current = id;
  }, []);
  const emit = useCallback((type, payload) => {
    live.current?.emit(type, payload);
  }, []);
  const draftOf = useCallback((id) => drafts.current.get(id) || "", []);
  const saveDraft = useCallback((id, text) => {
    drafts.current.set(id, text);
  }, []);

  const value = useMemo(
    () => ({
      enabled,
      client,
      people,
      invisible,
      error,
      refresh,
      connections,
      visible,
      unread,
      /** Ids of the people who are writing in a conversation. */
      typingIn: (id) =>
        Object.entries(typing[id] || {}).flatMap(([by, until]) =>
          until ? by : [],
        ),
      alerts,
      changeAlerts(update) {
        const next = { ...alerts, ...update };
        setAlerts(next);
        saveAlerts(next);
      },
      selected,
      setSelected: openChat,
      target,
      setTarget,
      panel,
      setPanel,
      person: people?.find((person) => person.id === selected),
      attachment,
      setAttachment,
      askAbout(question) {
        setAttachment(question);
        navigate("/messages");
      },
      /** Goes to a page from the chat, which covers that page on phones. */
      visit(path) {
        if (window.matchMedia("(max-width: 700px)").matches) setPanel(null);
        navigate(path);
      },
      act,
      change,
      emit,
      subscribe,
      setActive,
      markRead,
      outbox,
      draftOf,
      saveDraft,
    }),
    [
      enabled,
      client,
      people,
      invisible,
      error,
      refresh,
      connections,
      visible,
      unread,
      typing,
      alerts,
      selected,
      openChat,
      target,
      panel,
      attachment,
      navigate,
      act,
      change,
      emit,
      subscribe,
      setActive,
      markRead,
      outbox,
      draftOf,
      saveDraft,
    ],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

/** `person` after someone came or went, who may also be in this group. */
function withPresence(person, { id, online, activeAt = null }) {
  if (person.id === id) return { ...person, online, activeAt };
  if (!person.members?.some((member) => member.id === id)) return person;
  const members = person.members.map((member) =>
    member.id === id ? { ...member, online } : member,
  );
  return { ...person, members, online: members.some((m) => m.online) };
}

function withoutPast(typing, now) {
  const later = Object.entries(typing).map(([id, people]) => [
    id,
    Object.fromEntries(
      Object.entries(people).filter(([, until]) => until > now),
    ),
  ]);
  return Object.fromEntries(
    later.filter(([, people]) => Object.keys(people).length),
  );
}
