"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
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
    let source;
    let retry;
    function disconnect() {
      clearTimeout(retry);
      source?.close();
      source = null;
    }
    function connect() {
      disconnect();
      source = new EventSource("/api/chat/events");
      source.onmessage = ({ data }) => {
        const event = JSON.parse(data);
        outdated.current = true;
        if (event.type === "ready") {
          setConnections((n) => n + 1);
          void refresh();
        } else if (event.type === "message") {
          applyMessage(event.with, event.message);
          if (!known.current.has(event.with)) void refresh();
        } else if (event.type === "read") {
          patchConversation(event.with, (c) => c && { ...c, unread: 0 });
        } else if (event.type === "presence") {
          setPeople((old) =>
            old?.map((person) =>
              person.id === event.id
                ? { ...person, online: event.online }
                : person,
            ),
          );
        }
      };
      source.onerror = () => {
        // The browser reconnects by itself unless the server refused; asking
        // for the list then also finds out whether the session has ended.
        if (source?.readyState !== EventSource.CLOSED) return;
        void refresh();
        clearTimeout(retry);
        retry = setTimeout(connect, RETRY_MS);
      };
    }
    // Browsers allow only six HTTP/1.1 connections per site, so hidden tabs
    // give theirs up and catch up when they are shown again.
    const follow = () => (document.hidden ? disconnect() : connect());
    follow();
    document.addEventListener("visibilitychange", follow);
    return () => {
      document.removeEventListener("visibilitychange", follow);
      disconnect();
      setPeople(null);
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
