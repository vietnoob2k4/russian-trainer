import { canMessage, hasPermissions } from "../../shared/permissions.js";

const RECHECK_MS = 25000;
const MAX_SOCKETS_PER_USER = 10;

/**
 * Live Socket.IO connections of this process. They only carry events from the
 * server; everything sent here is also stored or can be fetched, so a missed
 * event only costs a refresh.
 */
export function createChatHub({ recheckMs = RECHECK_MS } = {}) {
  const online = new Map();

  function announce(user, isOnline) {
    for (const own of online.values())
      for (const socket of own)
        if (canMessage(socket.data.user, user))
          socket.emit("presence", { id: user.id, online: isOnline });
  }

  function add(socket) {
    const { user, reload } = socket.data;
    const own = online.get(user.id) || new Set();
    if (own.size >= MAX_SOCKETS_PER_USER) return socket.disconnect(true);
    if (!own.size) {
      online.set(user.id, own);
      announce(user, true);
    }
    own.add(socket);
    // A socket outlives the session that was allowed to open it.
    const timer = setInterval(async () => {
      try {
        const current = await reload();
        if (hasPermissions(current, ["CHAT_USE"])) socket.data.user = current;
        else socket.disconnect(true);
      } catch {
        /* Database hiccup: keep the socket and ask again next time. */
      }
    }, recheckMs);
    timer.unref?.();
    socket.on("disconnect", () => {
      clearInterval(timer);
      own.delete(socket);
      if (own.size) return;
      online.delete(user.id);
      announce(socket.data.user, false);
    });
  }

  return {
    isOnline: (userId) => online.has(userId),
    send(userId, type, payload) {
      for (const socket of online.get(userId) || []) socket.emit(type, payload);
    },
    /**
     * `authenticate` gets the handshake request and resolves to the user and a
     * `reload` function that resolves to null once their session has ended.
     */
    attach(io, authenticate) {
      io.use(async (socket, next) => {
        try {
          const session = await authenticate(socket.request);
          if (!hasPermissions(session?.user, ["CHAT_USE"]))
            return next(new Error("FORBIDDEN"));
          Object.assign(socket.data, session);
          next();
        } catch {
          next(new Error("UNAVAILABLE"));
        }
      });
      io.on("connection", add);
    },
    close() {
      for (const own of [...online.values()])
        for (const socket of [...own]) socket.disconnect(true);
    },
  };
}
