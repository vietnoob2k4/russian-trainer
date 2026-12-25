import { canMessage, canMessageGroup } from "../../shared/permissions.js";
import { isGroupId } from "../../shared/chat.js";
import { fail } from "./chat-input.mjs";

/**
 * The conversation that `user` calls `id`: a group of theirs, or the one with
 * that person. Requests name people and groups, never the stored key of a
 * conversation, so nobody can ask for one that is not their own.
 */
export async function openChat(ctx, id) {
  const { connection, user } = ctx;
  const { accounts, chat } = connection;
  const isGroup = isGroupId(id);
  const key = isGroup ? id : chat.keyOf(user.id, id);
  const [stored, users] = await Promise.all([
    chat.conversation(key),
    (ctx.usersPromise ??= accounts.listUsers()),
  ]);
  if (isGroup && !stored?.participants.includes(user.id))
    throw fail("Bạn không ở trong nhóm này.", 404);
  const conversation = stored || { _id: key, participants: [user.id, id] };
  const members = users.filter((other) =>
    conversation.participants.includes(other.id),
  );
  const other = isGroup ? null : members.find((member) => member.id === id);
  return {
    id,
    isGroup,
    isStored: !!stored,
    conversation,
    users,
    members,
    canSend: isGroup
      ? canMessageGroup(members)
      : !!other && canMessage(user, other) && !conversation.blockedBy?.length,
    /** What `viewerId` calls this conversation. */
    addressFor: (viewerId) => (isGroup || viewerId === user.id ? id : user.id),
  };
}

export function assertCanSend(chat) {
  if (chat.canSend) return;
  throw fail(
    chat.isGroup
      ? "Nhóm cần có ít nhất một giáo viên hoặc người quản lý để nhắn tin."
      : "Bạn không thể nhắn tin cho tài khoản này.",
    403,
  );
}

/** Sends an event to everyone in a conversation. */
export function tell(hub, chat, type, payload = {}, except = null) {
  for (const userId of chat.conversation.participants)
    if (userId !== except)
      hub.send(userId, type, { with: chat.addressFor(userId), ...payload });
}

/** Adds a message to a conversation and shows it to everyone there. */
export async function post(
  { connection, user, hub },
  chat,
  content,
  options = {},
) {
  const message = await connection.chat.add(
    chat.conversation,
    user.id,
    content,
    options,
  );
  tell(hub, chat, "message", { message });
  return message;
}

/** Changes a conversation; everyone in it reloads what they see of it. */
export async function changeChat({ connection, hub }, chat, update) {
  await connection.chat.change(chat.conversation, update);
  tell(hub, chat, "people");
}
