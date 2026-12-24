import { randomBytes } from "node:crypto";

const PAGE_SIZE = 20;
const KEEP_SECONDS = 90 * 24 * 60 * 60;

const publicNotification = ({ _id, kind, data, readAt, createdAt }) => ({
  id: _id,
  kind,
  data,
  read: !!readAt,
  createdAt,
});

/**
 * One row per recipient. Rows hold what happened (`kind` and `data`), not a
 * sentence, so the reader sees it in the language they use at that moment.
 */
export function createNotificationStore(db, now = Date.now) {
  const notifications = db.collection("notifications");

  // Ids sort by time, which makes them the paging cursor as well.
  let lastTime = 0;
  function newId() {
    lastTime = Math.max(now(), lastTime + 1);
    return `${lastTime.toString(36).padStart(9, "0")}-${randomBytes(6).toString("hex")}`;
  }

  return {
    async initialize() {
      await notifications.createIndex({ userId: 1, _id: -1 });
      await notifications.createIndex({ userId: 1, readAt: 1 });
      await notifications.createIndex(
        { createdAt: 1 },
        { expireAfterSeconds: KEEP_SECONDS },
      );
    },
    /**
     * `key` names the subject: a newer notification about it takes the place of
     * the ones that the recipient has not read yet.
     */
    async add(userIds, { kind, data, key = null }) {
      if (!userIds.length) return;
      if (key)
        await notifications.deleteMany({
          key,
          userId: { $in: userIds },
          readAt: null,
        });
      const createdAt = new Date(now());
      await notifications.insertMany(
        userIds.map((userId) => ({
          _id: newId(),
          userId,
          kind,
          data,
          key,
          readAt: null,
          createdAt,
        })),
      );
    },
    /** One page, newest first, starting just after the `before` notification. */
    async list(userId, before) {
      const [rows, unread] = await Promise.all([
        notifications
          .find({ userId, ...(before ? { _id: { $lt: before } } : {}) })
          .sort({ _id: -1 })
          .limit(PAGE_SIZE + 1)
          .toArray(),
        notifications.countDocuments({ userId, readAt: null }),
      ]);
      return {
        rows: rows.slice(0, PAGE_SIZE).map(publicNotification),
        hasMore: rows.length > PAGE_SIZE,
        unread,
      };
    },
    /** Marks one notification of `userId` as read, or all of them. */
    async markRead(userId, id) {
      await notifications.updateMany(
        { userId, readAt: null, ...(id ? { _id: id } : {}) },
        { $set: { readAt: new Date(now()) } },
      );
    },
  };
}
