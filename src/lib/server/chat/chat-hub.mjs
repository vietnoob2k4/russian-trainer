import { canMessage, hasPermissions } from "../../shared/permissions.js";

const HEARTBEAT_MS = 25000;
const MAX_STREAMS_PER_USER = 10;
const MAX_QUEUED_EVENTS = 200;
const encoder = new TextEncoder();

/**
 * Open Server-Sent Events streams of this process. Everything pushed here is
 * also stored or can be fetched, so a missed event only costs a refresh.
 */
export function createChatHub() {
  const streams = new Map();

  function write(stream, text) {
    try {
      // A reader that stopped reading must not pile up events in memory.
      if (stream.controller.desiredSize < -MAX_QUEUED_EVENTS)
        return stream.close();
      stream.controller.enqueue(encoder.encode(text));
    } catch {
      stream.close();
    }
  }
  const emit = (stream, event) =>
    write(stream, `data: ${JSON.stringify(event)}\n\n`);

  function announce(user, online) {
    for (const own of streams.values())
      for (const stream of own)
        if (canMessage(stream.user, user))
          emit(stream, { type: "presence", id: user.id, online });
  }

  return {
    isOnline: (userId) => streams.has(userId),
    send(userId, event) {
      for (const stream of streams.get(userId) || []) emit(stream, event);
    },
    /**
     * `reload` resolves to the user behind the session, or null once it ended:
     * a stream outlives the request that was authorized to open it.
     */
    open(user, reload, signal) {
      const own = streams.get(user.id) || new Set();
      if (own.size >= MAX_STREAMS_PER_USER) return null;
      const stream = { user, controller: null, close: null };
      let timer;
      stream.close = () => {
        if (!own.delete(stream)) return;
        clearInterval(timer);
        signal?.removeEventListener("abort", stream.close);
        if (!own.size) {
          streams.delete(user.id);
          announce(stream.user, false);
        }
        try {
          stream.controller.close();
        } catch {
          /* The client is already gone. */
        }
      };
      const body = new ReadableStream({
        start(controller) {
          stream.controller = controller;
          own.add(stream);
          streams.set(user.id, own);
          emit(stream, { type: "ready" });
          if (own.size === 1) announce(user, true);
          timer = setInterval(async () => {
            try {
              const current = await reload();
              if (!hasPermissions(current, ["CHAT_USE"])) return stream.close();
              stream.user = current;
            } catch {
              /* Database hiccup: keep the stream and ask again next time. */
            }
            write(stream, ": ping\n\n");
          }, HEARTBEAT_MS);
          timer.unref?.();
          signal?.addEventListener("abort", stream.close);
          if (signal?.aborted) stream.close();
        },
        cancel: () => stream.close(),
      });
      return new Response(body, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          // no-transform keeps compression from holding events back.
          "Cache-Control": "no-cache, no-transform",
          "X-Accel-Buffering": "no",
        },
      });
    },
    close() {
      for (const own of [...streams.values()])
        for (const stream of [...own]) stream.close();
    },
  };
}
