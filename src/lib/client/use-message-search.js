"use client";

import { useEffect, useState } from "react";
import { useChat } from "@/providers/chat-provider";

const AFTER_MS = 350;
const MIN_LETTERS = 2;

/**
 * Messages that contain `text`, in one conversation or in all of them.
 * `found` is null until there is an answer for what is asked now.
 */
export function useMessageSearch(text, withId) {
  const { act } = useChat();
  const [answer, setAnswer] = useState({});
  const query = text.trim();
  useEffect(() => {
    if (query.length < MIN_LETTERS) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      act("search", { text: query, with: withId })
        .then(({ results }) => ({ query, found: results }))
        .catch((e) => ({ query, error: e.message }))
        .then((next) => !cancelled && setAnswer(next));
    }, AFTER_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [act, query, withId]);
  return answer.query === query && query ? answer : { found: null };
}
