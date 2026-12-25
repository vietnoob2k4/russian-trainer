import { CHAT_THEMES, MAX_NICKNAME, TTL_OPTIONS } from "../../shared/chat.js";
import { assertCanSend, changeChat, openChat, post } from "./chat-context.mjs";
import { chatIdOf, choiceOf, emojiOf, fail, textOf } from "./chat-input.mjs";

const MINUTE = 60000;
// Minutes; -1 is until the user turns it back on.
const MUTE_OPTIONS = [0, 15, 60, 480, 1440, -1];
const FOREVER = 8640000000000000;

async function open(ctx, body) {
  if (ctx.limited("act"))
    throw fail("Bạn thao tác quá nhanh. Hãy chờ một phút.", 429);
  return openChat(ctx, chatIdOf(body.with));
}

/** Saves something only the user themselves sees of a conversation. */
async function changeOwn(ctx, chat, update) {
  if (!chat.isStored && !chat.canSend) {
    throw fail("Bạn không thể thao tác trên cuộc trò chuyện này.", 403);
  }
  await ctx.connection.chat.change(chat.conversation, update);
  ctx.hub.send(ctx.user.id, "people", { with: chat.id });
}

export const settingActions = {
  async mute(ctx, body) {
    const minutes = choiceOf(
      body.minutes,
      MUTE_OPTIONS,
      "Thời gian tắt thông báo không hợp lệ.",
    );
    const chat = await open(ctx, body);
    const mutedUntil =
      minutes < 0 ? FOREVER : minutes ? ctx.now() + minutes * MINUTE : 0;
    await changeOwn(ctx, chat, {
      $set: { [`prefs.${ctx.user.id}.mutedUntil`]: mutedUntil },
    });
    return { muted: mutedUntil };
  },

  async "pin-chat"(ctx, body) {
    const chat = await open(ctx, body);
    const pinned = body.pinned === true;
    await changeOwn(ctx, chat, {
      $set: { [`prefs.${ctx.user.id}.pinned`]: pinned },
    });
    return { pinned };
  },

  async archive(ctx, body) {
    const chat = await open(ctx, body);
    const archived = body.archived === true;
    await changeOwn(ctx, chat, {
      $set: { [`prefs.${ctx.user.id}.archived`]: archived },
    });
    return { archived };
  },

  async "mark-unread"(ctx, body) {
    const chat = await open(ctx, body);
    const field = `unread.${ctx.user.id}`;
    if (chat.isStored && !chat.conversation.unread?.[ctx.user.id])
      await changeOwn(ctx, chat, { $set: { [field]: 1 } });
    return { unread: true };
  },

  /** Empties a conversation for the user; the others keep theirs. */
  async clear(ctx, body) {
    const { connection, user } = ctx;
    const chat = await open(ctx, body);
    if (chat.isStored)
      await changeOwn(ctx, chat, {
        $set: {
          [`prefs.${user.id}.cleared`]: connection.chat.newId(),
          [`unread.${user.id}`]: 0,
        },
        $unset: {
          [`prefs.${user.id}.archived`]: "",
          [`prefs.${user.id}.pinned`]: "",
        },
      });
    return { cleared: true };
  },

  async block(ctx, body) {
    const { user, hub, calls } = ctx;
    const chat = await open(ctx, body);
    if (chat.isGroup) throw fail("Chỉ chặn được một người.");
    if (!chat.members.some((member) => member.id === chat.id))
      throw fail("Không tìm thấy tài khoản này.", 404);
    const blocked = body.blocked === true;
    const { _id, blockedBy = [] } = chat.conversation;
    await changeChat(ctx, chat, {
      [blocked ? "$addToSet" : "$pull"]: { blockedBy: user.id },
    });
    hub.setBlocked(user.id, chat.id, blocked || blockedBy.includes(chat.id));
    if (blocked) calls.expel(_id, user.id);
    return { blocked };
  },

  async theme(ctx, body) {
    const theme = choiceOf(body.theme, CHAT_THEMES, "Chủ đề không hợp lệ.");
    const chat = await open(ctx, body);
    assertCanSend(chat);
    if (theme === (chat.conversation.theme || "default")) return { theme };
    await changeChat(ctx, chat, { $set: { theme } });
    await post(ctx, chat, { event: { type: "theme" } });
    return { theme };
  },

  async emoji(ctx, body) {
    const emoji = emojiOf(body.emoji);
    const chat = await open(ctx, body);
    assertCanSend(chat);
    if (emoji === chat.conversation.emoji) return { emoji };
    await changeChat(ctx, chat, { $set: { emoji } });
    await post(ctx, chat, { event: { type: "emoji", value: emoji } });
    return { emoji };
  },

  /** An empty `name` removes the nickname. */
  async nickname(ctx, body) {
    const member = chatIdOf(body.member);
    const name = textOf(body.name, {
      min: 0,
      max: MAX_NICKNAME,
      message: `Biệt danh có tối đa ${MAX_NICKNAME} ký tự.`,
    });
    const chat = await open(ctx, body);
    assertCanSend(chat);
    if (!chat.members.some((other) => other.id === member))
      throw fail("Người này không ở trong cuộc trò chuyện.", 404);
    const field = `nicknames.${member}`;
    if (name === (chat.conversation.nicknames?.[member] || "")) return { name };
    await changeChat(
      ctx,
      chat,
      name ? { $set: { [field]: name } } : { $unset: { [field]: "" } },
    );
    await post(ctx, chat, {
      event: { type: "nickname", targets: [member], value: name },
    });
    return { name };
  },

  /** Makes new messages delete themselves after `seconds`. */
  async ttl(ctx, body) {
    const ttl = choiceOf(body.seconds, TTL_OPTIONS, "Thời gian không hợp lệ.");
    const chat = await open(ctx, body);
    assertCanSend(chat);
    // In a group this takes away what others will have written.
    if (chat.isGroup && !chat.conversation.admins.includes(ctx.user.id))
      throw fail("Chỉ quản trị viên nhóm làm được việc này.", 403);
    if (ttl === (chat.conversation.ttl || 0)) return { ttl };
    await changeChat(ctx, chat, { $set: { ttl } });
    await post(ctx, chat, { event: { type: "ttl", value: ttl } });
    return { ttl };
  },

  /** Whether others see when the user is active, and the other way round. */
  async status(ctx, body) {
    const { connection, user, hub } = ctx;
    if (ctx.limited("act"))
      throw fail("Bạn thao tác quá nhanh. Hãy chờ một phút.", 429);
    const invisible = body.invisible === true;
    await connection.chat.setInvisible(user.id, invisible);
    hub.setInvisible(user, invisible);
    hub.send(user.id, "people", {});
    return { invisible };
  },

  /** Publishes this device's public ECDH P-256 JWK (never accepts private keys). */
  async "e2ee-key"(ctx, body) {
    const jwk = body.publicKey;
    const keyId = body.keyId;
    if (
      !jwk ||
      typeof jwk !== "object" ||
      jwk.kty !== "EC" ||
      jwk.crv !== "P-256" ||
      typeof jwk.x !== "string" ||
      typeof jwk.y !== "string" ||
      jwk.x.length > 128 ||
      jwk.y.length > 128 ||
      "d" in jwk ||
      typeof keyId !== "string" ||
      !/^[0-9a-f]{16}$/.test(keyId)
    ) {
      throw fail("Khóa công khai E2EE không hợp lệ.");
    }
    const clean = { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y };
    return ctx.connection.chat.savePublicKey(ctx.user.id, {
      publicKey: clean,
      keyId,
    });
  },

  /** Returns public keys for a 1-1 conversation so clients derive the shared secret. */
  async "e2ee-peer"(ctx, body) {
    const chat = await open(ctx, body);
    if (chat.isGroup) {
      throw fail("Mã hóa đầu cuối chỉ hỗ trợ cuộc trò chuyện 1–1.");
    }
    const [self, peer] = await Promise.all([
      ctx.connection.chat.getPublicKey(ctx.user.id),
      ctx.connection.chat.getPublicKey(chat.id),
    ]);
    return {
      conversationId: chat.conversation._id,
      secretChat: !!chat.conversation.secretChat,
      self,
      peer,
    };
  },

  /** Toggles Secret Chat (true 1-1 E2EE) on a direct conversation. */
  async "secret-chat"(ctx, body) {
    const chat = await open(ctx, body);
    if (chat.isGroup) {
      throw fail("Mã hóa đầu cuối chỉ hỗ trợ cuộc trò chuyện 1–1.");
    }
    assertCanSend(chat);
    const enabled = body.enabled === true;
    if (enabled === !!chat.conversation.secretChat) {
      return { secretChat: enabled };
    }
    await changeChat(ctx, chat, { $set: { secretChat: enabled } });
    await post(ctx, chat, { event: { type: "secret", value: enabled } });
    return { secretChat: enabled };
  },

  /** Saves an encrypted client-side PIN backup of the user's E2EE identity key. */
  async "e2ee-backup-save"(ctx, body) {
    const b = body.backup;
    if (
      !b ||
      typeof b !== "object" ||
      b.v !== 1 ||
      typeof b.salt !== "string" ||
      b.salt.length < 12 ||
      b.salt.length > 64 ||
      typeof b.iv !== "string" ||
      b.iv.length < 12 ||
      b.iv.length > 64 ||
      typeof b.ct !== "string" ||
      b.ct.length < 32 ||
      b.ct.length > 4096
    ) {
      throw fail("Bản sao lưu khóa E2EE không hợp lệ.");
    }
    return ctx.connection.chat.saveKeyBackup(ctx.user.id, {
      v: 1,
      salt: b.salt,
      iv: b.iv,
      ct: b.ct,
    });
  },

  /** Returns the encrypted PIN backup blob so the client can decrypt locally. */
  async "e2ee-backup-load"(ctx) {
    return { backup: await ctx.connection.chat.getKeyBackup(ctx.user.id) };
  },
};
