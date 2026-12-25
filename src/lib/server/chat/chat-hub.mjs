import { canMessage, hasPermissions } from "../../shared/permissions.js";
import { pairKey } from "../http/input.mjs";

const RECHECK_MS = 25000;
const MAX_SOCKETS_PER_USER = 20;
const VISIBLE_WINDOW_MS = 10000;
const MAX_VISIBLE_EVENTS = 6;
// Setting up a call takes a few dozen signals per person in it.
const SIGNAL_WINDOW_MS = 10000;
const MAX_SIGNALS = 600;

/**
 * Live Socket.IO connections of this process. They carry events from the
 * server; what is said in them is also stored or can be fetched, so a missed
 * event only costs a refresh. Browsers use them to tell whether their tab is
 * in view and, during a call, to exchange signals with the other people in it.
 */
export function createChatHub({ recheckMs = RECHECK_MS, now = Date.now } = {}) {
  const online = new Map();
  const lastSeen = new Map();
  const invisible = new Set();
  const blocked = new Set();
  const goneListeners = new Set();
  let onSignal = () => {};
  // One shared interval revalidates connected sessions instead of one timer per socket.
  const recheckTimer = setInterval(async () => {
    const groups = new Map();
    for (const own of online.values()) {
      for (const socket of own) {
        const key = socket.data.sessionKey || socket.id;
        const list = groups.get(key) || [];
        list.push(socket);
        groups.set(key, list);
      }
    }
    await Promise.all(
      [...groups.values()].map(async (sockets) => {
        try {
          const current = await sockets[0].data.reload();
          if (hasPermissions(current, ["CHAT_USE"])) {
            for (const socket of sockets) socket.data.user = current;
          } else {
            for (const socket of sockets) socket.disconnect(true);
          }
        } catch {
          /* Database hiccup: keep sockets and ask again next time. */
        }
      }),
    );
  }, recheckMs);
  recheckTimer.unref?.();

  /** People count as online while one of their tabs is in view. */
  const isWatching = (userId) =>
    [...(online.get(userId) || [])].some((socket) => socket.data.visible);

  function announce(user, isOnline, activeAt = null) {
    if (invisible.has(user.id)) return;
    for (const [userId, own] of online) {
      if (invisible.has(userId) || blocked.has(pairKey(userId, user.id)))
        continue;
      for (const socket of own)
        if (canMessage(socket.data.user, user))
          socket.emit("presence", {
            id: user.id,
            online: isOnline,
            ...(isOnline ? {} : { activeAt }),
          });
    }
  }

  /** Runs `change`, and tells others if it made `user` come or go. */
  function track(user, change) {
    const before = isWatching(user.id);
    change();
    const after = isWatching(user.id);
    if (before === after) return;
    if (!after) lastSeen.set(user.id, now());
    announce(user, after, lastSeen.get(user.id));
  }

  function relaySignals(socket) {
    let count = 0;
    let windowEnd = 0;
    socket.on("signal", (signal) => {
      if (now() > windowEnd) {
        windowEnd = now() + SIGNAL_WINDOW_MS;
        count = 0;
      }
      if (++count <= MAX_SIGNALS && signal && typeof signal === "object")
        onSignal(socket.data, signal);
    });
  }

  function add(socket) {
    const { data } = socket;
    const { user, reload } = data;
    const own = online.get(user.id) || new Set();
    if (own.size >= MAX_SOCKETS_PER_USER) return socket.disconnect(true);
    const { client, hidden } = socket.handshake.auth || {};
    data.client =
      typeof client === "string" && /^[a-z0-9-]{8,64}$/i.test(client)
        ? client
        : null;
    data.visible = false;
    online.set(user.id, own);
    own.add(socket);
    const show = (visible) =>
      track(data.user, () => {
        data.visible = visible;
      });
    show(hidden !== true);
    let visibleWindowEnd = 0;
    let visibleEvents = 0;
    socket.on("visible", (visible) => {
      const nextVisible = visible === true;
      if (nextVisible === data.visible) return;
      if (now() > visibleWindowEnd) {
        visibleWindowEnd = now() + VISIBLE_WINDOW_MS;
        visibleEvents = 0;
      }
      if (++visibleEvents > MAX_VISIBLE_EVENTS) return;
      show(nextVisible);
    });
    relaySignals(socket);
    socket.on("disconnect", () => {
      track(data.user, () => own.delete(socket));
      if (!own.size) online.delete(user.id);
      for (const listener of goneListeners) listener(user.id, data.client);
    });
  }

  const setBlocked = (a, b, isBlocked) =>
    blocked[isBlocked ? "add" : "delete"](pairKey(a, b));

  return {
    isOnline: (userId) => !invisible.has(userId) && isWatching(userId),
    lastSeen: (userId) => lastSeen.get(userId),
    /** `client` limits the event to one tab of that person. */
    send(userId, type, payload, client) {
      for (const socket of online.get(userId) || [])
        if (!client || socket.data.client === client)
          socket.emit(type, payload);
    },
    hasClient: (userId, client) =>
      [...(online.get(userId) || [])].some(
        (socket) => socket.data.client === client,
      ),
    setBlocked,
    isBlocked: (a, b) => blocked.has(pairKey(a, b)),
    setInvisible(user, isInvisible) {
      if (isInvisible) {
        announce(user, false);
        invisible.add(user.id);
      } else if (invisible.delete(user.id)) {
        announce(user, isWatching(user.id));
      }
    },
    /** Calls `listener` with a user and tab whose connection has ended. */
    onGone: (listener) => goneListeners.add(listener),
    /** `handler` gets the sending user and tab, and what the browser sent. */
    onSignal(handler) {
      onSignal = handler;
    },
    /**
     * `authenticate` gets the handshake request and resolves to the user, a
     * `reload` function that resolves to null once their session has ended,
     * whether they are `invisible` and who they are `blocked` from.
     */
    attach(io, authenticate) {
      io.use(async (socket, next) => {
        try {
          const session = await authenticate(socket.request);
          if (!hasPermissions(session?.user, ["CHAT_USE"]))
            return next(new Error("FORBIDDEN"));
          const { user, reload, sessionKey } = session;
          Object.assign(socket.data, { user, reload, sessionKey });
          if (session.invisible) invisible.add(user.id);
          for (const other of session.blocked || [])
            setBlocked(user.id, other, true);
          next();
        } catch {
          next(new Error("UNAVAILABLE"));
        }
      });
      io.on("connection", add);
    },
    close() {
      clearInterval(recheckTimer);
      for (const own of [...online.values()])
        for (const socket of [...own]) socket.disconnect(true);
    },
  };
}
