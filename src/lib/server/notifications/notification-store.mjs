import { createTimeIds } from "../db/time-ids.mjs";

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

  const newId = createTimeIds(now);
  return {
    async initialize() {
      await notifications.createIndex({ userId: 1, _id: -1 });
      await notifications.createIndex({ userId: 1, readAt: 1 });
      // Two scans at the same moment cannot send the same alert twice.
      await notifications.createIndex(
        { userId: 1, once: 1 },
        {
          unique: true,
          partialFilterExpression: { once: { $type: "string" } },
        },
      );
      await notifications.createIndex(
        { createdAt: 1 },
        { expireAfterSeconds: KEEP_SECONDS },
      );
    },
    /**
     * `key` names the subject: a newer notification about it takes the place of
     * the ones that the recipient has not read yet. `once` names something
     * that nobody has to hear twice, read or not. Resolves to those who got it.
     */
    async add(userIds, { kind, data, key = null, once }) {
      if (once && userIds.length) {
        const told = await notifications
          .find({ once, userId: { $in: userIds } })
          .toArray();
        const known = new Set(told.map((row) => row.userId));
        userIds = userIds.filter((id) => !known.has(id));
      }
      if (!userIds.length) return [];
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
          ...(once ? { once } : {}),
          readAt: null,
          createdAt,
        })),
      );
      return userIds;
    },
    /** Takes back what `userIds` have not read yet about `key`. */
    async withdraw(key, userIds) {
      if (userIds.length)
        await notifications.deleteMany({
          key,
          userId: { $in: userIds },
          readAt: null,
        });
    },
    /** One page, newest first, starting just after the `before` notification. */
    async list(userId, { before, unreadOnly = false } = {}) {
      const [rows, unread] = await Promise.all([
        notifications
          .find({
            userId,
            ...(before ? { _id: { $lt: before } } : {}),
            ...(unreadOnly ? { readAt: null } : {}),
          })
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
