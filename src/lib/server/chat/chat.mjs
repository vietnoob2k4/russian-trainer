import { hasPermissions } from "../../shared/permissions.js";
import { assertCanSend, openChat, post, tell } from "./chat-context.mjs";
import { downloadFile, uploadFile } from "./chat-files.mjs";
import { groupActions } from "./chat-groups.mjs";
import { chatIdOf, fail } from "./chat-input.mjs";
import { messageActions } from "./chat-messages.mjs";
import { listPeople } from "./chat-people.mjs";
import { settingActions } from "./chat-settings.mjs";

const FILES_PATH = "/api/chat/files/";
const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

/** Servers that help two browsers find a direct way to each other. */
function iceServersOf(env) {
  const listOf = (value) =>
    value
      .split(",")
      .map((url) => url.trim())
      .filter(Boolean);
  const servers = [
    { urls: listOf(env.STUN_URLS || "stun:stun.l.google.com:19302") },
  ];
  if (env.TURN_URLS)
    servers.push({
      urls: listOf(env.TURN_URLS),
      username: env.TURN_USERNAME || "",
      credential: env.TURN_CREDENTIAL || "",
    });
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
    const iceServers = iceServersOf(ctx.env);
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
      iceServers: iceServersOf(ctx.env),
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
export async function handleChat(request, ctx) {
  if (!hasPermissions(ctx.user, ["CHAT_USE"]))
    return json(
      {
        error: "Tài khoản của bạn chưa được cấp quyền nhắn tin.",
        code: "FORBIDDEN",
      },
      403,
    );
  const { pathname } = new URL(request.url);
  try {
    if (pathname.startsWith(FILES_PATH)) {
      if (request.method !== "GET")
        throw fail("Phương thức không hỗ trợ.", 405);
      return await downloadFile(
        ctx,
        request,
        pathname.slice(FILES_PATH.length),
      );
    }
    if (request.method !== "POST") throw fail("Phương thức không hỗ trợ.", 405);
    const action = pathname.slice("/api/chat/".length);
    if (action === "upload") return json(await uploadFile(ctx, request));
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw fail("Dữ liệu không hợp lệ.");
    if (!Object.hasOwn(actions, action))
      throw fail("Không tìm thấy chức năng.", 404);
    return json(await actions[action](ctx, body));
  } catch (error) {
    return json(
      {
        error: error.status
          ? error.message
          : "Không gửi hoặc tải được tin nhắn. Hãy thử lại.",
      },
      error.status || 503,
    );
  }
}
