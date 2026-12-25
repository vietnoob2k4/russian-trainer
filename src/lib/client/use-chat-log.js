"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useChat } from "@/providers/chat-provider";
import { registerFileQueries } from "./chat-media";
import {
  aroundPage,
  emptyLog,
  withLatest,
  withMessage,
  withNewer,
  withOlder,
  withUpdate,
  withoutExpired,
  withoutMessage,
} from "./chat-log";

/** The messages of one conversation, kept up to date. */
export function useChatLog(id) {
  const { act, subscribe, connections } = useChat();
  const [log, setLog] = useState(emptyLog);
  const [error, setError] = useState("");
  const loading = useRef(false);
  const hasNewer = useRef(false);
  useEffect(() => {
    hasNewer.current = log.hasNewer;
  }, [log.hasNewer]);

  /** Resolves to the page, or to null if it could not be loaded. */
  const load = useCallback(
    async (range, put) => {
      if (loading.current) return null;
      loading.current = true;
      try {
        const page = await act("messages", { with: id, ...range });
        if (page?.fileQueries) registerFileQueries("chat", page.fileQueries);
        setLog((old) => put(old, page));
        setError("");
        return page;
      } catch (e) {
        setError(e.message);
        return null;
      } finally {
        loading.current = false;
      }
    },
    [act, id],
  );

  // Again after every reconnection, unless an old part is being read: that
  // one goes on to the newest messages page by page.
  useEffect(() => {
    if (hasNewer.current) return;
    let cancelled = false;
    act("messages", { with: id })
      .then((page) => {
        if (cancelled) return;
        if (page?.fileQueries) registerFileQueries("chat", page.fileQueries);
        setLog((old) => withLatest(old, page));
        setError("");
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [act, id, connections]);

  useEffect(
    () =>
      subscribe((event) => {
        if (event.with !== id) return;
        if (event.type === "message")
          setLog((old) => withMessage(old, event.message));
        if (event.type === "update")
          setLog((old) => withUpdate(old, event.message));
        if (event.type === "removed")
          setLog((old) => withoutMessage(old, event.id));
      }),
    [subscribe, id],
  );

  // Messages that delete themselves leave the screen on time.
  useEffect(() => {
    const { log: now, next } = withoutExpired(log, Date.now());
    if (now !== log) return setLog(now);
    if (!next) return;
    const wait = Math.min(next - Date.now(), 2 ** 31 - 1);
    const timer = setTimeout(() => setLog((old) => ({ ...old })), wait);
    return () => clearTimeout(timer);
  }, [log]);

  const { messages } = log;
  return {
    log,
    error,
    // Nothing is left on screen once all of it has deleted itself; without an
    // id these load the newest messages.
    loadOlder: () => load({ before: messages[0]?.id }, withOlder),
    loadNewer: () => load({ after: messages.at(-1)?.id }, withNewer),
    loadLatest: () =>
      load({}, (old, page) => withLatest({ ...old, hasNewer: true }, page)),
    /**
     * Shows the part of the conversation that a message is in. Resolves to
     * false if the message is gone, and to null if that could not be found out.
     */
    async loadAround(messageId) {
      const isIn = (page) => page.messages.some((m) => m.id === messageId);
      const page = await load({ around: messageId }, (old, next) =>
        isIn(next) ? aroundPage(next) : old,
      );
      return page && isIn(page);
    },
    /** Show a change right away, before the server tells everyone. */
    update: (message) => setLog((old) => withUpdate(old, message)),
    remove: (messageId) => setLog((old) => withoutMessage(old, messageId)),
  };
}
