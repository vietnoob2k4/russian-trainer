import { randomBytes } from "node:crypto";
import { canMessage, hasPermissions } from "../../shared/permissions.js";
import { MAX_GROUP_NAME, isGroupId } from "../../shared/chat.js";
import {
  assertCanSend,
  changeChat,
  openChat,
  post,
  tell,
} from "./chat-context.mjs";
import { chatIdOf, fail, listOf, textOf } from "./chat-input.mjs";

const MAX_MEMBERS = 200;
// The message id under which a group's photo is attached to the group.
const PHOTO = "photo";

function limit(ctx) {
  if (ctx.limited("act"))
    throw fail("Bạn thao tác quá nhanh. Hãy chờ một phút.", 429);
}

const nameOf = (value) =>
  textOf(value, {
    min: 0,
    max: MAX_GROUP_NAME,
    message: `Tên nhóm có tối đa ${MAX_GROUP_NAME} ký tự.`,
  });

/** People are added to groups by those who may also write to them. */
function invitedOf(user, users, ids) {
  return ids.map((id) => {
    const other = users.find((candidate) => candidate.id === id);
    if (!other || !canMessage(user, other))
      throw fail(
        `Bạn không thể thêm ${other?.username || "tài khoản này"} vào nhóm.`,
        403,
      );
    return other;
  });
}

async function openGroup(ctx, value) {
  limit(ctx);
  const id = chatIdOf(value);
  if (!isGroupId(id)) throw fail("Nhóm không hợp lệ.");
  return openChat(ctx, id);
}

function assertAdmin(chat, user) {
  if (!chat.conversation.admins.includes(user.id))
    throw fail("Chỉ quản trị viên nhóm làm được việc này.", 403);
}

/** `chat` as it is with other people in it. */
const withParticipants = (chat, participants) => ({
  ...chat,
  conversation: { ...chat.conversation, participants },
});

/** Who takes over a group without admins: staff before learners. */
function successorOf(chat, participants) {
  const members = participants.map((id) =>
    chat.members.find((member) => member.id === id),
  );
  const staff = members.find(
    (member) => member && hasPermissions(member, ["CHAT_ANYONE"]),
  );
  return staff?.id || participants[0];
}

export const groupActions = {
  async "group-create"(ctx, body) {
    const { connection, user, hub } = ctx;
    const ids = listOf(body.members, chatIdOf, {
      max: MAX_MEMBERS - 1,
      message: "Hãy chọn ít nhất một người cho nhóm.",
    });
    const name = nameOf(body.name);
    limit(ctx);
    const members = invitedOf(user, await connection.accounts.listUsers(), ids);
    const group = await connection.chat.createGroup(user, members, name);
    const chat = await openChat(ctx, group._id);
    await post(ctx, chat, { event: { type: "created" } }, { unread: ids });
    tell(hub, chat, "people");
    return { id: group._id };
  },

  async "group-add"(ctx, body) {
    const ids = listOf(body.members, chatIdOf, {
      max: MAX_MEMBERS,
      message: "Hãy chọn người để thêm vào nhóm.",
    });
    const chat = await openGroup(ctx, body.with);
    const { participants } = chat.conversation;
    const added = invitedOf(ctx.user, chat.users, ids).filter(
      (other) => !participants.includes(other.id),
    );
    if (!added.length) throw fail("Những người này đã ở trong nhóm.", 409);
    if (participants.length + added.length > MAX_MEMBERS)
      throw fail(`Nhóm có tối đa ${MAX_MEMBERS} người.`, 409);
    const targets = added.map((other) => other.id);
    await ctx.connection.chat.change(chat.conversation, {
      $addToSet: { participants: { $each: targets } },
      $set: Object.fromEntries(
        added.map((other) => [`names.${other.id}`, other.username]),
      ),
    });
    const larger = withParticipants(chat, [...participants, ...targets]);
    await post(
      ctx,
      larger,
      { event: { type: "added", targets } },
      { unread: targets },
    );
    tell(ctx.hub, larger, "people");
    return { added: targets.length };
  },

  /** Removes someone, or lets the user leave. */
  async "group-remove"(ctx, body) {
    const { connection, user, hub, calls } = ctx;
    const member = chatIdOf(body.member);
    const chat = await openGroup(ctx, body.with);
    const { conversation } = chat;
    const isLeaving = member === user.id;
    if (!isLeaving) assertAdmin(chat, user);
    if (!conversation.participants.includes(member))
      throw fail("Người này không ở trong nhóm.", 404);
    const rest = conversation.participants.filter((id) => id !== member);
    calls.expel(conversation._id, member);
    if (rest.length) {
      await connection.chat.change(conversation, {
        $pull: { participants: member, admins: member },
        $unset: {
          [`prefs.${member}`]: "",
          [`unread.${member}`]: "",
          [`seen.${member}`]: "",
          [`nicknames.${member}`]: "",
        },
      });
      if (!conversation.admins.some((id) => id !== member))
        await connection.chat.change(conversation, {
          $addToSet: { admins: successorOf(chat, rest) },
        });
      const smaller = withParticipants(chat, rest);
      await post(ctx, smaller, {
        event: isLeaving
          ? { type: "left" }
          : { type: "removed", targets: [member] },
      });
      tell(hub, smaller, "people");
    } else {
      const rows = await connection.chat.purge(conversation._id);
      for (const { _id, files } of rows)
        await connection.chatFiles.release(
          files.map((file) => file.id),
          _id,
        );
      if (conversation.photo)
        await connection.chatFiles.release([conversation.photo], PHOTO);
    }
    hub.send(member, "people", { with: conversation._id });
    return { removed: true };
  },

  async "group-admin"(ctx, body) {
    const member = chatIdOf(body.member);
    const chat = await openGroup(ctx, body.with);
    assertAdmin(chat, ctx.user);
    const { participants, admins } = chat.conversation;
    if (!participants.includes(member))
      throw fail("Người này không ở trong nhóm.", 404);
    const isAdmin = body.admin === true;
    if (admins.includes(member) === isAdmin) return { admin: isAdmin };
    if (!isAdmin && admins.length === 1)
      throw fail("Nhóm cần ít nhất một quản trị viên.", 409);
    await changeChat(ctx, chat, {
      [isAdmin ? "$addToSet" : "$pull"]: { admins: member },
    });
    await post(ctx, chat, {
      event: { type: isAdmin ? "admin" : "unadmin", targets: [member] },
    });
    return { admin: isAdmin };
  },

  async "group-name"(ctx, body) {
    const name = nameOf(body.name);
    const chat = await openGroup(ctx, body.with);
    assertCanSend(chat);
    if (name === (chat.conversation.name || "")) return { name };
    await changeChat(ctx, chat, { $set: { name } });
    await post(ctx, chat, { event: { type: "name", value: name } });
    return { name };
  },

  /** `photo` is an uploaded picture, or null for none. */
  async "group-photo"(ctx, body) {
    const { chatFiles } = ctx.connection;
    if (body.photo !== null && !/^[0-9a-f]{32}$/.test(body.photo))
      throw fail("Ảnh nhóm không hợp lệ.");
    const chat = await openGroup(ctx, body.with);
    assertCanSend(chat);
    const { _id: conversationId, photo: old } = chat.conversation;
    if (body.photo) {
      const [file] = await chatFiles.pending([body.photo], ctx.user.id);
      if (file.kind !== "image") throw fail("Hãy chọn một tệp ảnh.");
      await chatFiles.attach([file.id], { conversationId, messageId: PHOTO });
    } else if (!old) return { photo: null };
    await changeChat(ctx, chat, { $set: { photo: body.photo } });
    if (old) await chatFiles.release([old], PHOTO);
    await post(ctx, chat, { event: { type: "photo", value: !!body.photo } });
    return { photo: body.photo };
  },

  /** Creates, rotates, or disables a shareable invite link for a group. */
  async "group-invite"(ctx, body) {
    const chat = await openGroup(ctx, body.with);
    assertAdmin(chat, ctx.user);
    const mode = body.mode || "get";
    if (mode === "disable") {
      await changeChat(ctx, chat, { $unset: { inviteCode: "" } });
      return { inviteCode: null };
    }
    if (
      mode === "create" ||
      mode === "rotate" ||
      !chat.conversation.inviteCode
    ) {
      if (mode === "get")
        return { inviteCode: chat.conversation.inviteCode || null };
      const code = randomBytes(12).toString("base64url");
      await changeChat(ctx, chat, { $set: { inviteCode: code } });
      return { inviteCode: code };
    }
    return { inviteCode: chat.conversation.inviteCode || null };
  },

  /** Joins a group via a valid invite link code. */
  async "group-join"(ctx, body) {
    limit(ctx);
    const code = typeof body.code === "string" ? body.code.trim() : "";
    if (!/^[A-Za-z0-9_-]{8,40}$/.test(code)) {
      throw fail("Liên kết mời nhóm không hợp lệ.");
    }
    const conv = await ctx.connection.chat.groupByInvite(code);
    if (!conv) throw fail("Liên kết mời đã hết hạn hoặc không tồn tại.", 404);
    if (conv.participants.includes(ctx.user.id)) {
      return { id: conv._id, alreadyMember: true };
    }
    if (conv.participants.length >= MAX_MEMBERS) {
      throw fail(`Nhóm đã đủ tối đa ${MAX_MEMBERS} người.`, 409);
    }
    await ctx.connection.chat.change(conv, {
      $addToSet: { participants: ctx.user.id },
      $set: { [`names.${ctx.user.id}`]: ctx.user.username },
    });
    const chat = await openChat(ctx, conv._id);
    await post(ctx, chat, {
      event: { type: "added", targets: [ctx.user.id] },
    });
    tell(ctx.hub, chat, "people");
    return { id: conv._id, alreadyMember: false };
  },
};
