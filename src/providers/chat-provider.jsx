"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { io } from "socket.io-client";
import { useTrainer } from "@/providers/trainer-provider";

const ChatContext = createContext(null);
const RETRY_MS = 10000;

export function useChat() {
  return useContext(ChatContext);
}

/** Keeps the contact list, unread counts and the live connection. */
export function ChatProvider({ children }) {
  const { user, api, can, navigate } = useTrainer();
  const enabled = can("CHAT_USE");
  const userId = user?.id;
  const [people, setPeople] = useState(null);
  const [error, setError] = useState("");
  // Grows with every (re)connection, when messages may have been missed.
  const [connections, setConnections] = useState(0);
  const [attachment, setAttachment] = useState(null);
  // The open conversation, shared by the chat page and the floating chat.
  const [selected, setSelected] = useState(null);
  // The open floating panel: "chat", "assistant" or null. One at a time.
  const [panel, setPanel] = useState(null);
  const listeners = useRef(new Set());
  const active = useRef(null);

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
        setPeople(next.people);
      }
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      loading.current = false;
    }
  }, [api]);

  const patchConversation = useCallback((id, change) => {
    setPeople((old) =>
      old?.map((person) =>
        person.id === id
          ? { ...person, conversation: change(person.conversation) }
          : person,
      ),
    );
  }, []);

  const markRead = useCallback(
    (id) => {
      patchConversation(id, (c) => c && { ...c, unread: 0 });
      api("/api/chat/read", { with: id }).catch(() => {});
    },
    [api, patchConversation],
  );

  const applyMessage = useCallback(
    (id, message) => {
      const incoming = message.from === id;
      const reading = incoming && active.current === id;
      patchConversation(id, (c) => ({
        lastMessage: { from: message.from, text: message.text },
        updatedAt: message.createdAt,
        unread: (c?.unread || 0) + (incoming && !reading ? 1 : 0),
      }));
      if (reading) markRead(id);
      for (const listener of listeners.current) listener(id, message);
    },
    [markRead, patchConversation],
  );

  const known = useRef(new Set());
  useEffect(() => {
    known.current = new Set(people?.map((person) => person.id));
  }, [people]);

  useEffect(() => {
    if (!enabled || !userId) return;
    let retry;
    const socket = io({
      autoConnect: false,
      forceNew: true,
      transports: ["websocket", "polling"],
      tryAllTransports: true,
      reconnectionDelayMax: RETRY_MS,
    });
    // Lost connections come back by themselves, but not ones that the server
    // refused or ended. Asking for the list also finds out whether the session
    // is over, and keeps it usable while there is no live connection.
    const recover = () => {
      void refresh();
      clearTimeout(retry);
      if (!socket.active) retry = setTimeout(() => socket.connect(), RETRY_MS);
    };
    socket.on("connect", () => {
      setConnections((n) => n + 1);
      void refresh();
    });
    socket.on("connect_error", recover);
    socket.on("disconnect", (reason) => {
      if (reason === "io server disconnect") recover();
    });
    socket.onAny(() => {
      outdated.current = true;
    });
    socket.on("message", ({ with: id, message }) => {
      applyMessage(id, message);
      if (!known.current.has(id)) void refresh();
    });
    socket.on("read", ({ with: id }) =>
      patchConversation(id, (c) => c && { ...c, unread: 0 }),
    );
    socket.on("presence", ({ id, online }) =>
      setPeople((old) =>
        old?.map((person) =>
          person.id === id ? { ...person, online } : person,
        ),
      ),
    );
    // Someone with only hidden tabs is not online, and an open conversation
    // there must not count as read. The tab catches up when it is shown again.
    const disconnect = () => {
      clearTimeout(retry);
      socket.disconnect();
    };
    const follow = () => (document.hidden ? disconnect() : socket.connect());
    follow();
    document.addEventListener("visibilitychange", follow);
    return () => {
      document.removeEventListener("visibilitychange", follow);
      disconnect();
      setPeople(null);
      setSelected(null);
      setAttachment(null);
    };
  }, [enabled, userId, applyMessage, patchConversation, refresh]);

  const subscribe = useCallback((listener) => {
    listeners.current.add(listener);
    return () => listeners.current.delete(listener);
  }, []);
  const setActive = useCallback((id) => {
    active.current = id;
  }, []);

  return (
    <ChatContext.Provider
      value={{
        enabled,
        people,
        error,
        refresh,
        connections,
        unread: (people || []).reduce(
          (sum, person) => sum + (person.conversation?.unread || 0),
          0,
        ),
        selected,
        setSelected,
        panel,
        setPanel,
        person: people?.find((person) => person.id === selected),
        attachment,
        setAttachment,
        askAbout(question) {
          setAttachment(question);
          navigate("/messages");
        },
        subscribe,
        setActive,
        markRead,
        applyMessage,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}
