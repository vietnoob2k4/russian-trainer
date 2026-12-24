"use client";

import { useCallback, useRef, useState } from "react";
import { uploadFile } from "./chat-media";

const release = (item) => {
  for (const { url } of item.files) if (url) URL.revokeObjectURL(url);
};

/**
 * Messages on their way. Each conversation sends one after another, so they
 * arrive in the order they were written. What fails stays, with its `error`,
 * to be sent again or thrown away.
 *
 * A file is `{ name, kind, url, ready }`: a preview, and a promise of what
 * `uploadFile` takes. `onSent` gets every message that arrived.
 */
export function useOutbox({ act, lang, onSent }) {
  const [items, setItems] = useState([]);
  // By conversation: the last delivery, whether a message is being sent right
  // now, and the ones held back meanwhile.
  const lines = useRef(new Map());

  const update = useCallback(
    (key, change) =>
      setItems((old) =>
        old.map((item) => (item.key === key ? { ...item, ...change } : item)),
      ),
    [],
  );
  const discard = useCallback((item) => {
    release(item);
    setItems((old) => old.filter((other) => other.key !== item.key));
  }, []);

  const deliver = useCallback(
    (item) => {
      const { key, with: id, content, files } = item;
      const line = lines.current.get(id) || {
        last: Promise.resolve(),
        isSending: false,
        held: [],
      };
      lines.current.set(id, line);
      update(key, { error: "", progress: 0 });

      async function attach(file, i) {
        // Already there from an attempt that failed later on.
        file.id ||= (
          await uploadFile(await file.ready, {
            lang,
            onProgress: (share) =>
              update(key, { progress: (i + share) / files.length }),
          })
        ).id;
        return file.id;
      }
      line.last = line.last.then(async () => {
        try {
          const ids = [];
          for (const [i, file] of files.entries())
            ids.push(await attach(file, i));
          line.isSending = true;
          const { message } = await act("send", {
            with: id,
            ...content,
            ...(ids.length ? { files: ids } : {}),
          });
          discard(item);
          onSent(id, message);
        } catch (e) {
          update(key, { error: e.message });
        }
        line.isSending = false;
        for (const message of line.held.splice(0)) onSent(id, message);
      });
    },
    [act, discard, lang, onSent, update],
  );

  const send = useCallback(
    (id, content, files = []) => {
      const item = {
        key: `${Date.now()}-${Math.random()}`,
        with: id,
        content,
        files,
      };
      setItems((old) => [...old, item]);
      deliver(item);
    },
    [deliver],
  );

  /**
   * Takes a message of the user's own that came over the live connection
   * while one is being sent there: most likely it is that one, which would
   * show twice for a moment. Returns whether it was taken.
   */
  const hold = useCallback((id, message) => {
    const line = lines.current.get(id);
    if (!line?.isSending) return false;
    line.held.push(message);
    return true;
  }, []);

  return { items, send, retry: deliver, discard, hold };
}
