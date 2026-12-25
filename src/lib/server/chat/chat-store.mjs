import { randomBytes } from "node:crypto";
import { previewOf, summaryOf } from "../../shared/chat.js";
import { accentPattern } from "../../shared/text-match.js";
import { createTimeIds } from "../db/time-ids.mjs";

const PAGE_SIZE = 30;
// Parts that only some messages have; they are stored and shown as they are.
const PARTS = [
  "question",
  "files",
  "sticker",
  "poll",
  "place",
  "call",
  "event",
  "shared",
  "replyTo",
  "mentions",
  "forwarded",
  "reactions",
  "expiresAt",
];

export function publicMessage(row) {
  const message = {
    id: row._id,
    from: row.senderId,
    text: row.text || "",
    createdAt: row.createdAt,
  };
  for (const part of PARTS)
    if (row[part] !== undefined) message[part] = row[part];
  if (row.editedAt) message.edited = true;
  if (row.deletedAt) message.unsent = true;
  return message;
}

/**
 * Conversations of two people and of groups. Nothing here checks who is
 * asking: `openChat` decides which conversations a user reaches, and only
 * those may be passed in.
 */
export function createChatStore(db, now = Date.now) {
  const conversations = db.collection("chat_conversations");
  const messages = db.collection("chat_messages");
  const settings = db.collection("chat_settings");

  const newId = createTimeIds(now);

  /**
   * Messages of `conversation` that `userId` still has: not removed by them,
   * not from before they cleared it, not past their time.
   */
  function visible(conversation, userId, range = {}) {
    const cleared = conversation.prefs?.[userId]?.cleared;
    const ids = { ...range };
    if (cleared && !(ids.$gt > cleared)) ids.$gt = cleared;
    return {
      conversationId: conversation._id,
      hiddenFor: { $ne: userId },
      // TTL indexes delete within a minute or so, not on the second.
      expiresAt: { $not: { $lte: new Date(now()) } },
      ...(Object.keys(ids).length ? { _id: ids } : {}),
    };
  }

  /** A conversation of two people is stored once there is something in it. */
  async function change({ _id, kind, participants }, update) {
    const isGroup = kind === "group";
    const save = () =>
      conversations.updateOne(
        { _id },
        {
          ...update,
          ...(isGroup
            ? {}
            : { $setOnInsert: { participants: [...participants].sort() } }),
        },
        { upsert: !isGroup },
      );
    try {
      await save();
    } catch (error) {
      // Both people opened the conversation at the same moment.
      if (error.code !== 11000) throw error;
      await save();
    }
  }

  async function changeMessage(id, update) {
    const row = await messages.findOneAndUpdate({ _id: id }, update, {
      returnDocument: "after",
    });
    if (!row) return null;
    const message = publicMessage(row);
    await conversations.updateOne(
      { _id: row.conversationId, "lastMessage.id": id },
      { $set: { lastMessage: summaryOf(message) } },
    );
    return message;
  }

  return {
    newId,
    change,
    keyOf: (a, b) => [a, b].sort().join(":"),
    async initialize() {
      await Promise.all([
        messages.createIndex({ conversationId: 1, _id: -1 }),
        messages.createIndex(
          { conversationId: 1, "replyTo.id": 1 },
          { partialFilterExpression: { "replyTo.id": { $exists: true } } },
        ),
        messages.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
        conversations.createIndex({ participants: 1, updatedAt: -1 }),
        settings.createIndex({ invisible: 1 }),
      ]);
    },

    conversation: (key) => conversations.findOne({ _id: key }),
    conversationsOf: (userId) =>
      conversations
        .find({ participants: userId })
        .sort({ updatedAt: -1 })
        .toArray(),

    /** Whether a user is in any of these conversations. */
    isInAny: async (keys, userId) =>
      !!(await conversations.findOne({
        _id: { $in: keys },
        participants: userId,
      })),

    async createGroup(creator, members, name) {
      const everyone = [creator, ...members];
      const createdAt = new Date(now());
      const group = {
        _id: `g-${randomBytes(12).toString("hex")}`,
        kind: "group",
        name,
        participants: everyone.map((user) => user.id),
        admins: [creator.id],
        // Kept when people leave, because their messages stay in the group.
        names: Object.fromEntries(
          everyone.map((user) => [user.id, user.username]),
        ),
        createdBy: creator.id,
        createdAt,
        updatedAt: createdAt,
      };
      await conversations.insertOne(group);
      return group;
    },

    /**
     * One page, oldest first: the latest messages, or the ones just before
     * `before`, just after `after` or on both sides of `around`.
     */
    async page(conversation, userId, { before, after, around } = {}) {
      const find = (range, direction, limit) =>
        messages
          .find(visible(conversation, userId, range))
          .sort({ _id: direction })
          .limit(limit)
          .toArray();
      if (around) {
        const half = PAGE_SIZE / 2;
        const [older, newer] = await Promise.all([
          find({ $lte: around }, -1, half + 1),
          find({ $gt: around }, 1, half + 1),
        ]);
        return {
          messages: [
            ...older.slice(0, half).reverse(),
            ...newer.slice(0, half),
          ].map(publicMessage),
          hasMore: older.length > half,
          hasNewer: newer.length > half,
        };
      }
      if (after) {
        const rows = await find({ $gt: after }, 1, PAGE_SIZE + 1);
        return {
          messages: rows.slice(0, PAGE_SIZE).map(publicMessage),
          hasNewer: rows.length > PAGE_SIZE,
        };
      }
      const rows = await find(before ? { $lt: before } : {}, -1, PAGE_SIZE + 1);
      return {
        messages: rows.slice(0, PAGE_SIZE).reverse().map(publicMessage),
        hasMore: rows.length > PAGE_SIZE,
      };
    },

    /** The stored row, which the functions below take. */
    message: (conversation, id, userId) =>
      messages.findOne(visible(conversation, userId, { $eq: id })),

    async pinned(conversation, userId) {
      const pins = conversation.pins || [];
      if (!pins.length) return [];
      const rows = await messages
        .find(visible(conversation, userId, { $in: pins }))
        .toArray();
      return rows
        .sort((a, b) => pins.indexOf(b._id) - pins.indexOf(a._id))
        .map(publicMessage);
    },

    /** Messages in any of `found` that contain `text`, newest first. */
    async search(found, userId, text) {
      if (!found.length) return [];
      const rows = await messages
        .find({
          $or: found.map((conversation) => visible(conversation, userId)),
          text: { $regex: accentPattern(text), $options: "i" },
        })
        .sort({ _id: -1 })
        .limit(PAGE_SIZE)
        .toArray();
      return rows.map((row) => ({
        conversationId: row.conversationId,
        message: publicMessage(row),
      }));
    },

    /** Messages with files of these `kinds`, or else with links. */
    async media(conversation, userId, kinds, before) {
      const rows = await messages
        .find({
          ...visible(conversation, userId, before ? { $lt: before } : {}),
          ...(kinds
            ? { "files.kind": { $in: kinds } }
            : { text: { $regex: "https?://", $options: "i" } }),
        })
        .sort({ _id: -1 })
        .limit(PAGE_SIZE + 1)
        .toArray();
      return {
        messages: rows.slice(0, PAGE_SIZE).map(publicMessage),
        hasMore: rows.length > PAGE_SIZE,
      };
    },

    /**
     * Stores a message and moves its conversation to the top. `unread` names
     * who gets something to read: by default everyone else, but nobody when
     * something merely happened in the conversation.
     */
    async add(conversation, senderId, content, { id = newId(), unread } = {}) {
      const { _id: conversationId, participants, ttl } = conversation;
      const createdAt = new Date(now());
      const row = {
        _id: id,
        conversationId,
        senderId,
        text: "",
        ...content,
        ...(ttl && !content.event
          ? { expiresAt: new Date(now() + ttl * 1000) }
          : {}),
        createdAt,
      };
      await messages.insertOne(row);
      const message = publicMessage(row);
      const others = participants.filter((userId) => userId !== senderId);
      const readers = unread ?? (content.event || content.call ? [] : others);
      await change(conversation, {
        $set: {
          lastMessage: summaryOf(message),
          updatedAt: createdAt,
          // Someone who just left the group no longer reads it.
          ...(participants.includes(senderId)
            ? { [`seen.${senderId}`]: id, [`unread.${senderId}`]: 0 }
            : {}),
        },
        ...(readers.length
          ? {
              $inc: Object.fromEntries(
                readers.map((userId) => [`unread.${userId}`, 1]),
              ),
            }
          : {}),
        // Something new brings an archived conversation back.
        $unset: Object.fromEntries(
          participants.map((userId) => [`prefs.${userId}.archived`, ""]),
        ),
      });
      return message;
    },

    async addUnread(conversation, userIds) {
      if (userIds.length)
        await change(conversation, {
          $inc: Object.fromEntries(
            userIds.map((userId) => [`unread.${userId}`, 1]),
          ),
        });
    },

    async edit(row, text, mentions) {
      await messages.updateMany(
        { conversationId: row.conversationId, "replyTo.id": row._id },
        { $set: { "replyTo.text": previewOf({ text }) } },
      );
      return changeMessage(row._id, {
        $set: { text, mentions, editedAt: new Date(now()) },
      });
    },

    /** Takes a message back: nothing of what it said stays in the database. */
    async unsend(row) {
      const { _id, conversationId, senderId } = row;
      await messages.updateMany(
        { conversationId, "replyTo.id": _id },
        {
          $set: {
            replyTo: { id: _id, from: senderId, kind: "unsent", text: "" },
          },
        },
      );
      await conversations.updateOne(
        { _id: conversationId },
        { $pull: { pins: _id } },
      );
      return changeMessage(_id, {
        $set: { text: "", deletedAt: new Date(now()) },
        $unset: Object.fromEntries(
          PARTS.filter((part) => part !== "expiresAt").map((part) => [
            part,
            "",
          ]),
        ),
      });
    },

    /** Removes a message for one person; the others keep it. */
    async hide(row, userId) {
      await messages.updateOne(
        { _id: row._id },
        { $addToSet: { hiddenFor: userId } },
      );
      await conversations.updateOne(
        { _id: row.conversationId, "lastMessage.id": row._id },
        { $set: { [`prefs.${userId}.hidden`]: row._id } },
      );
    },

    /** Sets one field of a message; `null` removes it. */
    mark: (id, path, value) =>
      changeMessage(
        id,
        value === null
          ? { $unset: { [path]: "" } }
          : { $set: { [path]: value } },
      ),

    addPollOption: (id, option) =>
      changeMessage(id, { $push: { "poll.options": option } }),

    /** Resolves to the id of the last message that now counts as seen. */
    async markRead({ _id, lastMessage }, userId) {
      const seen = lastMessage?.id;
      await conversations.updateOne(
        { _id },
        {
          $set: {
            [`unread.${userId}`]: 0,
            ...(seen ? { [`seen.${userId}`]: seen } : {}),
          },
        },
      );
      return seen;
    },

    /** Deletes a group that everyone left; resolves to rows that had files. */
    async purge(key) {
      const rows = await messages
        .find({ conversationId: key, "files.0": { $exists: true } })
        .toArray();
      await messages.deleteMany({ conversationId: key });
      await conversations.deleteOne({ _id: key });
      return rows;
    },

    /** People who chose not to show when they are active. */
    async invisibleUsers() {
      const rows = await settings.find({ invisible: true }).toArray();
      return new Set(rows.map((row) => row._id));
    },
    async setInvisible(userId, invisible) {
      await settings.updateOne(
        { _id: userId },
        { $set: { invisible } },
        { upsert: true },
      );
    },
  };
}
