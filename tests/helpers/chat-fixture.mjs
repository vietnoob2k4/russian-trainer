import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { Server } from "socket.io";
import { io as connect } from "socket.io-client";
import service from "../../src/lib/server/exam/exam-service.mjs";
import { createAccountStore } from "../../src/lib/server/auth/accounts.mjs";
import { createProfileStore } from "../../src/lib/server/auth/profile-store.mjs";
import { createAdminStore } from "../../src/lib/server/admin/admin.mjs";
import { createBlogStore } from "../../src/lib/server/blog/blog-store.mjs";
import { createChatFiles } from "../../src/lib/server/chat/chat-files.mjs";
import { createChatStore } from "../../src/lib/server/chat/chat-store.mjs";
import { createExamStore } from "../../src/lib/server/db/database.mjs";
import { createBackend } from "../../src/lib/server/http/api-handler.mjs";
import { createNotificationStore } from "../../src/lib/server/notifications/notification-store.mjs";
import { createSocialFiles } from "../../src/lib/server/social/social-files.mjs";
import { createSocialStore } from "../../src/lib/server/social/social-store.mjs";
import { fakeDatabase } from "./fake-database.mjs";

export const ORIGIN = "http://localhost:4173";
const PASSWORD = "chat-test-password";

/**
 * TEST_MONGODB_URL runs these tests against a real MongoDB instead of the fake
 * one, in databases of their own that are dropped afterwards.
 */
async function openDatabase(t) {
  const url = process.env.TEST_MONGODB_URL;
  if (!url) return fakeDatabase().db;
  const client = await new MongoClient(url).connect();
  const db = client.db(`russo-test-${randomUUID()}`);
  t.after(async () => {
    await db.dropDatabase();
    await client.close();
  });
  return db;
}

/**
 * A backend with an admin, two teachers and two students. `clock.now` can be
 * moved; every person can call the chat and open live connections.
 */
export async function chatFixture(
  t,
  { maxBytes, maxPerOwner, socialBytes, env = {} } = {},
) {
  const db = await openDatabase(t);
  const clock = { now: Date.now() };
  const now = () => clock.now;
  // Sessions keep to the real time, so moving the clock logs nobody out.
  const accounts = createAccountStore(db);
  const chat = createChatStore(db, now);
  const chatFiles = createChatFiles(db, { now, maxBytes, maxPerOwner });
  const profile = createProfileStore(db, now);
  await chat.initialize();
  await chatFiles.initialize();
  const social = createSocialStore(db, {
    now,
    files: createSocialFiles(db, { now, maxBytes: socialBytes }),
  });
  await social.initialize();
  const app = createBackend({
    service,
    env,
    now,
    requireAccounts: true,
    databaseSettings: { username: "db", password: "db-password" },
    connect: async () => ({
      accounts,
      chat,
      chatFiles,
      profile,
      social,
      notifications: createNotificationStore(db, now),
      blog: createBlogStore(db),
      admin: createAdminStore(db),
      store: createExamStore(db),
      forUser: (id) => createExamStore(db, `app-user:${id}`),
      close: async () => {},
    }),
  });
  t.after(() => app.close());
  await accounts.setup({
    teacher: { username: "admin", password: PASSWORD },
    student: { username: "anna", password: PASSWORD },
  });
  const admin = await accounts.login({ username: "admin", password: PASSWORD });
  for (const [username, role] of [
    ["boris", "student"],
    ["teacher", "teacher"],
    ["olga", "teacher"],
  ])
    await accounts.manageUser(
      { action: "create", username, password: PASSWORD, role },
      admin,
    );

  const server = createServer();
  const io = new Server(server, { maxHttpBufferSize: 100000 });
  app.attachChat(io);
  t.after(() => io.close());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const site = `http://127.0.0.1:${server.address().port}`;

  const people = {};
  for (const username of ["admin", "anna", "boris", "teacher", "olga"]) {
    const user = await accounts.login({ username, password: PASSWORD });
    const cookie = `russo.account=${await accounts.createSession(user)}`;
    const fetch = (path, options = {}) =>
      app.fetch(
        new Request(`${ORIGIN}${path}`, {
          ...options,
          headers: { origin: ORIGIN, cookie, ...options.headers },
        }),
      );
    people[username] = {
      id: user.id,
      username,
      fetch,
      /** The response as `{ status, body }`. */
      async call(action, body = {}) {
        const response = await fetch(`/api/chat/${action}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        return { status: response.status, body: await response.json() };
      },
      /** The answer to something that has to succeed. */
      async do(action, body) {
        const { status, body: answer } = await this.call(action, body);
        if (status !== 200)
          throw new Error(`${username} ${action}: ${status} ${answer.error}`);
        return answer;
      },
      say(to, text, more = {}) {
        return this.do("send", { with: to, text, ...more }).then(
          ({ message }) => message,
        );
      },
      async person(id) {
        return (await this.do("people")).people.find((p) => p.id === id);
      },
      async texts(id, range = {}) {
        const { messages } = await this.do("messages", { with: id, ...range });
        return messages.map((message) => message.text);
      },
      async upload(bytes, query = {}) {
        const response = await fetch(
          `/api/chat/upload?${new URLSearchParams(query)}`,
          { method: "POST", body: bytes, duplex: "half" },
        );
        return { status: response.status, body: await response.json() };
      },
      /** A browser tab: its live events wait in a queue. */
      async listen({ client = randomUUID(), hidden = false } = {}) {
        const socket = connect(site, {
          forceNew: true,
          reconnection: false,
          transports: ["websocket"],
          auth: { client, hidden },
          extraHeaders: { cookie, origin: site },
        });
        t.after(() => socket.disconnect());
        const events = [];
        let wake;
        socket.onAny((type, payload) => {
          events.push({ type, ...payload });
          wake?.();
        });
        await new Promise((resolve, reject) => {
          socket.on("connect", resolve);
          socket.on("connect_error", reject);
        });
        return {
          client,
          socket,
          close: () => socket.disconnect(),
          /** The next event of this type; earlier ones are skipped. */
          async next(type, test = () => true) {
            const timeout = AbortSignal.timeout(4000);
            while (!timeout.aborted) {
              const event = events.shift();
              if (event?.type === type && test(event)) return event;
              if (!event)
                await new Promise((resolve) => {
                  wake = resolve;
                  setTimeout(resolve, 50);
                });
            }
            throw new Error(`${username} got no "${type}" event`);
          },
          /** Everything that came until now, after a moment for stragglers. */
          async drain() {
            await new Promise((resolve) => setTimeout(resolve, 60));
            return events.splice(0);
          },
        };
      },
    };
  }
  /** A group of the teacher with these people; resolves to its id. */
  const createGroup = (name = "A1", names = ["anna", "boris"]) =>
    people.teacher
      .do("group-create", {
        name,
        members: names.map((username) => people[username].id),
      })
      .then(({ id }) => id);
  return { ...people, app, accounts, adminUser: admin, clock, createGroup, db };
}
