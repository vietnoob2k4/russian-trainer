import { canMessage, canMessageGroup } from "../../shared/permissions.js";

/** The part of a conversation that shows in the list, or null if empty. */
function latestOf(conversation, userId, now) {
  const { lastMessage: last, prefs = {}, unread = {} } = conversation;
  const { cleared, hidden } = prefs[userId] || {};
  if (!last || (cleared && !(last.id > cleared))) return null;
  const gone =
    last.id && last.id === hidden
      ? "hidden"
      : last.expiresAt && last.expiresAt.getTime() <= now
        ? "expired"
        : null;
  return {
    lastMessage: gone
      ? { id: last.id, from: last.from, kind: gone, text: "" }
      : last,
    unread: unread[userId] || 0,
    updatedAt: conversation.updatedAt,
    // Until which message each of the others has read.
    seen: Object.fromEntries(
      Object.entries(conversation.seen || {}).filter(([id]) => id !== userId),
    ),
  };
}

/** What `userId` and everyone else set for a conversation. */
function settingsOf(conversation, userId, now) {
  const own = conversation.prefs?.[userId] || {};
  return {
    theme: conversation.theme || "default",
    emoji: conversation.emoji || null,
    nicknames: conversation.nicknames || {},
    pins: conversation.pins || [],
    ttl: conversation.ttl || 0,
    muted: own.mutedUntil > now ? own.mutedUntil : 0,
    pinned: !!own.pinned,
    archived: !!own.archived,
  };
}

/** Everyone `user` may write to or has written with, and their groups. */
export async function listPeople({ connection, user, hub, calls, now }) {
  const { accounts, chat, profile } = connection;
  const [users, conversations, invisible] = await Promise.all([
    accounts.listUsers(),
    chat.conversationsOf(user.id),
    chat.invisibleUsers(),
  ]);
  const ids = users.map((other) => other.id);
  const avatarDetails = profile?.avatarDetailsOf
    ? await profile.avatarDetailsOf(ids)
    : null;
  const avatars = avatarDetails
    ? null
    : (await profile?.avatarsOf?.(ids)) || new Map();
  const byKey = new Map(conversations.map((row) => [row._id, row]));
  const byId = new Map(users.map((other) => [other.id, other]));
  const time = now();

  /** When someone was last active, for those who share it with each other. */
  function presenceOf(other, mayKnow) {
    if (!mayKnow || invisible.has(user.id) || invisible.has(other.id))
      return { online: false, activeAt: null };
    const online = hub.isOnline(other.id);
    const activeAt = Math.max(
      hub.lastSeen(other.id) || 0,
      other.lastActiveAt ? new Date(other.lastActiveAt).getTime() : 0,
    );
    return { online, activeAt: activeAt || null };
  }
  const personOf = (other) => {
    const detail = avatarDetails?.get(other.id);
    return {
      id: other.id,
      username: other.username,
      roles: other.roles,
      avatar: detail
        ? detail.avatarUrl || null
        : avatars?.get(other.id) || null,
      avatarFrame: detail?.avatarFrame || "none",
    };
  };

  const people = users
    .filter((other) => other.id !== user.id)
    .flatMap((other) => {
      const conversation = byKey.get(chat.keyOf(user.id, other.id)) || {};
      const latest = latestOf(conversation, user.id, time);
      const allowed = canMessage(user, other);
      if (!latest && !allowed) return [];
      const blockedBy = conversation.blockedBy || [];
      const canSend = allowed && !blockedBy.length;
      return {
        ...personOf(other),
        kind: "person",
        canSend,
        blocked: blockedBy.includes(user.id),
        ...presenceOf(other, canSend),
        ...settingsOf(conversation, user.id, time),
        conversation: latest,
        call: calls.of(conversation._id),
      };
    });

  const groups = conversations
    .filter((conversation) => conversation.kind === "group")
    .map((group) => {
      const rows = group.participants.map((id) => byId.get(id)).filter(Boolean);
      const members = rows.map((other) => ({
        ...personOf(other),
        // Being in a group together does not show people to each other.
        online: presenceOf(other, canMessage(user, other)).online,
      }));
      const others = members.filter((member) => member.id !== user.id);
      const nameOf = (member) =>
        group.nicknames?.[member.id] || member.username;
      return {
        id: group._id,
        kind: "group",
        // Unnamed groups go by the people in them.
        username: group.name || others.map(nameOf).join(", ") || user.username,
        name: group.name || "",
        photo: group.photo || null,
        roles: [],
        members,
        names: group.names,
        admins: group.admins,
        canSend: canMessageGroup(rows),
        blocked: false,
        online: others.some((member) => member.online),
        activeAt: null,
        ...settingsOf(group, user.id, time),
        conversation: latestOf(group, user.id, time),
        call: calls.of(group._id),
      };
    });
  return {
    people: [...people, ...groups],
    me: { invisible: invisible.has(user.id) },
  };
}
