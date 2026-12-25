import { createHmac } from "node:crypto";
import { hasPermissions } from "../../shared/permissions.js";
import { createActionRouter } from "../http/action-router.mjs";
import { fail } from "../http/errors.mjs";
import { json } from "../http/respond.mjs";
import { assertCanSend, openChat, post, tell } from "./chat-context.mjs";
import { downloadFile, uploadFile } from "./chat-files.mjs";
import { groupActions } from "./chat-groups.mjs";
import { chatIdOf } from "./chat-input.mjs";
import { messageActions } from "./chat-messages.mjs";
import { listPeople } from "./chat-people.mjs";
import { settingActions } from "./chat-settings.mjs";

const FILES_PATH = "/api/chat/files/";

const TURN_TTL_SECONDS = 12 * 60 * 60;

/** Servers that help two browsers find a direct way to each other. */
function iceServersOf(env, userId = "user", now = Date.now) {
  const listOf = (value) =>
    value
      .split(",")
      .map((url) => url.trim())
      .filter(Boolean);
  const servers = [
    { urls: listOf(env.STUN_URLS || "stun:stun.l.google.com:19302") },
  ];
  if (env.TURN_URLS) {
    let username = env.TURN_USERNAME || "";
    let credential = env.TURN_CREDENTIAL || "";
    if (env.TURN_SECRET) {
      const expiry = Math.floor(now() / 1000) + TURN_TTL_SECONDS;
      username = `${expiry}:${userId}`;
      credential = createHmac("sha1", env.TURN_SECRET)
        .update(username)
        .digest("base64");
    }
    servers.push({
      urls: listOf(env.TURN_URLS),
      username,
      credential,
    });
  }
  return servers;
}

/** The browser tab a call runs in, which has to be connected for signals. */
function clientOf({ hub, user }, value) {
  if (typeof value !== "string" || !hub.hasClient(user.id, value))
    throw fail(
      "Chưa có kết nối trực tiếp. Hãy tải lại trang rồi thử lại.",
      409,
    );
  return value;
}

const callActions = {
  /** Calls everyone in the conversation, or joins the call that is on. */
  async "call-start"(ctx, body) {
    const { connection, user, hub, calls } = ctx;
    const id = chatIdOf(body.with);
    const client = clientOf(ctx, body.client);
    if (ctx.limited("call"))
      throw fail("Bạn gọi quá nhiều lần. Hãy chờ một phút.", 429);
    const chat = await openChat(ctx, id);
    assertCanSend(chat);
    const { conversation } = chat;
    const iceServers = iceServersOf(ctx.env, user.id, ctx.now);
    if (calls.of(conversation._id))
      return { call: calls.join(user, client, chat), iceServers };
    const details = { id: calls.newId(), video: body.video === true };
    const messageId = connection.chat.newId();
    const call = calls.start(user, client, chat, {
      ...details,
      async settle(outcome) {
        const message = await connection.chat.mark(messageId, "call", {
          ...details,
          ...outcome,
        });
        tell(hub, chat, "update", { message });
        if (outcome.status !== "missed") return;
        await connection.chat.addUnread(
          conversation,
          conversation.participants.filter((other) => other !== user.id),
        );
        tell(hub, chat, "people");
      },
    });
    try {
      await post(
        ctx,
        chat,
        { call: { ...details, status: "active" } },
        { id: messageId },
      );
    } catch (error) {
      calls.leave(user, client, chat);
      throw error;
    }
    return { call, iceServers };
  },

  async "call-join"(ctx, body) {
    const id = chatIdOf(body.with);
    const client = clientOf(ctx, body.client);
    const chat = await openChat(ctx, id);
    assertCanSend(chat);
    return {
      call: ctx.calls.join(ctx.user, client, chat, body.id),
      iceServers: iceServersOf(ctx.env, ctx.user.id, ctx.now),
    };
  },

  async "call-leave"(ctx, body) {
    const chat = await openChat(ctx, chatIdOf(body.with));
    ctx.calls.leave(ctx.user, body.client, chat);
    return { left: true };
  },

  async "call-decline"(ctx, body) {
    const chat = await openChat(ctx, chatIdOf(body.with));
    ctx.calls.decline(ctx.user, chat);
    return { declined: true };
  },
};

const actions = {
  people: listPeople,
  ...messageActions,
  ...groupActions,
  ...settingActions,
  ...callActions,
};

/**
 * `ctx` holds the database `connection`, the signed-in `user`, the `hub` with
 * everyone's sockets, the running `calls`, the clock `now`, the settings in
 * `env` and `limited(kind)`, which counts one more action of that kind and
 * tells whether that is too many.
 */
const chatRouter = createActionRouter({
  prefix: "/api/chat/",
  actions,
  fallback: "Không gửi hoặc tải được tin nhắn. Hãy thử lại.",
  special: {
    "files/": async (request, ctx, id) => {
      if (request.method !== "GET")
        throw fail("Phương thức không hỗ trợ.", 405);
      return downloadFile(ctx, request, id);
    },
    upload: async (request, ctx) => {
      if (request.method !== "POST")
        throw fail("Phương thức không hỗ trợ.", 405);
      return json(await uploadFile(ctx, request));
    },
  },
});

export async function handleChat(request, ctx) {
  if (!hasPermissions(ctx.user, ["CHAT_USE"]))
    return json(
      {
        error: "Tài khoản của bạn chưa được cấp quyền nhắn tin.",
        code: "FORBIDDEN",
      },
      403,
    );
  return chatRouter(request, ctx);
}
