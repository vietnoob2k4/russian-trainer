import { randomBytes } from "node:crypto";

const PAGE_SIZE = 30;

const publicMessage = ({ _id, senderId, text, question, createdAt }) => ({
  id: _id,
  from: senderId,
  text,
  ...(question ? { question } : {}),
  createdAt,
});

/**
 * One-to-one conversations. Callers name the two people, never a conversation,
 * so whoever is signed in can only ever reach conversations of their own.
 */
export function createChatStore(db, now = Date.now) {
  const conversations = db.collection("chat_conversations");
  const messages = db.collection("chat_messages");
  const keyOf = (a, b) => [a, b].sort().join(":");

  // Ids sort by time, which makes them the paging cursor as well.
  let lastTime = 0;
  function newId() {
    lastTime = Math.max(now(), lastTime + 1);
    return `${lastTime.toString(36).padStart(9, "0")}-${randomBytes(6).toString("hex")}`;
  }

  return {
    async initialize() {
      await messages.createIndex({ conversationId: 1, _id: -1 });
      await conversations.createIndex({ participants: 1, updatedAt: -1 });
    },
    /** Conversations of one user, keyed by the other person's id. */
    async conversationsOf(userId) {
      const rows = await conversations
        .find({ participants: userId })
        .sort({ updatedAt: -1 })
        .toArray();
      return new Map(
        rows.map((row) => [
          row.participants.find((id) => id !== userId),
          {
            lastMessage: row.lastMessage,
            unread: row.unread?.[userId] || 0,
            updatedAt: row.updatedAt,
          },
        ]),
      );
    },
    /** One page, oldest first, ending just before the `before` message. */
    async messages(userId, otherId, before) {
      const rows = await messages
        .find({
          conversationId: keyOf(userId, otherId),
          ...(before ? { _id: { $lt: before } } : {}),
        })
        .sort({ _id: -1 })
        .limit(PAGE_SIZE + 1)
        .toArray();
      return {
        messages: rows.slice(0, PAGE_SIZE).reverse().map(publicMessage),
        hasMore: rows.length > PAGE_SIZE,
      };
    },
    async send(senderId, recipientId, { text, question }) {
      const createdAt = new Date(now());
      const message = {
        _id: newId(),
        conversationId: keyOf(senderId, recipientId),
        senderId,
        text,
        ...(question ? { question } : {}),
        createdAt,
      };
      await messages.insertOne(message);
      const save = () =>
        conversations.updateOne(
          { _id: message.conversationId },
          {
            $setOnInsert: { participants: [senderId, recipientId].sort() },
            $set: {
              lastMessage: { from: senderId, text: text.slice(0, 120) },
              updatedAt: createdAt,
            },
            $inc: { [`unread.${recipientId}`]: 1 },
          },
          { upsert: true },
        );
      try {
        await save();
      } catch (error) {
        // Both people opened the conversation at the same moment.
        if (error.code !== 11000) throw error;
        await save();
      }
      return publicMessage(message);
    },
    async markRead(userId, otherId) {
      await conversations.updateOne(
        { _id: keyOf(userId, otherId) },
        { $set: { [`unread.${userId}`]: 0 } },
      );
    },
  };
}
