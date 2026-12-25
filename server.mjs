import { createServer } from "node:http";

// Runs Next.js and the chat's Socket.IO endpoint on one port. `next dev` and
// `next start` cannot accept WebSockets of our own.
const dev = process.argv.includes("--dev");
process.env.NODE_ENV ||= dev ? "development" : "production";
const hostname = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 4173);

const [{ default: next }, { Server }] = await Promise.all([
  import("next"),
  import("socket.io"),
]);

const server = createServer();
const app = next({
  dev,
  hostname,
  port,
  httpServer: server,
});
await app.prepare();
const handle = app.getRequestHandler();
server.on("request", (request, response) => handle(request, response));

// Imported after prepare(), which loads the .env files the backend reads.
const [{ backend }, { handshakeRequest, hasSameOrigin }, { accountToken }] =
  await Promise.all([
    import("./src/lib/server/backend.mjs"),
    import("./src/lib/server/http/request-origin.mjs"),
    import("./src/lib/server/auth/accounts.mjs"),
  ]);
const io = new Server(server, {
  serveClient: false,
  // Messages are sent through /api/chat/send. What browsers send here are the
  // signals of a call, which describe their sound and video.
  maxHttpBufferSize: 100000,
  allowRequest(incoming, callback) {
    const request = handshakeRequest(incoming);
    if (!hasSameOrigin(request) || !accountToken(request)) {
      return callback("FORBIDDEN", false);
    }
    callback(null, true);
  },
});
backend.attachChat(io);

server.listen(port, hostname, () =>
  console.log(`[russo] Đang chạy tại http://${hostname}:${port}`),
);

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  setTimeout(() => process.exit(0), 4000).unref();
  await Promise.allSettled([io.close(), backend.close(), app.close()]);
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
