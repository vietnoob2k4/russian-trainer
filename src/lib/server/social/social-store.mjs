import { createTimeIds } from "../db/time-ids.mjs";
import { pairKey } from "../http/input.mjs";

const MAX_ROWS = 1000;

/** What every collection of the community is used for. */
function tableOf(collection) {
  const get = (id) => collection.findOne({ _id: id });
  const find = (query, { sort = { _id: -1 }, limit = MAX_ROWS, fields } = {}) =>
    collection
      .find(query, fields ? { projection: fields } : {})
      .sort(sort)
      .limit(limit)
      .toArray();
  return {
    get,
    find,
    count: (query) => collection.countDocuments(query),
    add: (row) => collection.insertOne(row),
    remove: (query) => collection.deleteMany(query),
    /** Resolves to the row as it is after the change, or null without one. */
    async change(id, update) {
      return collection.findOneAndUpdate({ _id: id }, update, {
        returnDocument: "after",
      });
    },
    /** One page, newest first. `older` is what the next one starts `before`. */
    async page(query, { before, size }) {
      const found = await find(
        before ? { $and: [query, { _id: { $lt: before } }] } : query,
        { limit: size + 1 },
      );
      const rows = found.slice(0, size);
      return { rows, older: found.length > size ? rows.at(-1)._id : null };
    },
  };
}

/**
 * Posts, comments, stories and who is friends with whom. Nothing here checks
 * who is asking: social-context.mjs decides what a reader may see.
 */
export function createSocialStore(db, { now = Date.now, files } = {}) {
  const collection = (name) => db.collection(`social_${name}`);
  const people = collection("people");
  const friends = collection("friends");
  const reports = collection("reports");
  const posts = collection("posts");

  return {
    newId: createTimeIds(now),
    /** Pictures and videos; the same kind of store as the chat's. */
    files,
    posts: tableOf(posts),
    comments: tableOf(collection("comments")),
    stories: tableOf(collection("stories")),
    /**
     * One row per reported thing, with everyone who reported it. A post is
     * marked as long as something on it is reported.
     */
    reports: {
      ...tableOf(reports),
      async add(id, about, userId, report) {
        await reports.updateOne(
          { _id: id },
          {
            $setOnInsert: { ...about, createdAt: new Date(now()) },
            $set: { [`by.${userId}`]: { ...report, at: new Date(now()) } },
          },
          { upsert: true },
        );
        await posts.updateOne(
          { _id: about.postId },
          { $set: { reported: true } },
        );
      },
      /** Closes the report about a post, or the ones about its comments. */
      async close(postId, commentIds = [null]) {
        const { deletedCount } = await reports.deleteMany({
          postId,
          commentId: { $in: commentIds },
        });
        if (deletedCount && !(await reports.countDocuments({ postId })))
          await posts.updateOne({ _id: postId }, { $unset: { reported: "" } });
      },
    },

    async initialize() {
      for (const field of ["authorId", "groupId", "tags", "savedBy"])
        await posts.createIndex({ [field]: 1, _id: -1 });
      const comments = collection("comments");
      await comments.createIndex({ postId: 1, parentId: 1, _id: -1 });
      await friends.createIndex({ users: 1 });
      await reports.createIndex({ postId: 1 });
      const stories = collection("stories");
      await stories.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      await stories.createIndex({ authorId: 1, expiresAt: 1 });
      await files?.initialize();
    },

    /**
     * What people set for themselves. Someone is in the community from the
     * first time they open it; before that nobody finds them there.
     */
    people: {
      get: (userId) => people.findOne({ _id: userId }),
      join: (userId) =>
        people.updateOne(
          { _id: userId },
          { $setOnInsert: { joinedAt: new Date(now()) } },
          { upsert: true },
        ),
      change: (userId, update) =>
        people.updateOne(
          { _id: userId },
          { ...update, $setOnInsert: { joinedAt: new Date(now()) } },
          { upsert: true },
        ),
      /** People who are there and did not ask to be left out of lists. */
      listed: () =>
        people
          .find({ unlisted: { $ne: true } }, { projection: { joinedAt: 1 } })
          .toArray(),
    },

    /** One row per pair; without `since` it is a request made by `from`. */
    friends: {
      of: (userId) => friends.find({ users: userId }).toArray(),
      /** Friendships that any of these people have. */
      among: (userIds) =>
        friends
          .find({ users: { $in: userIds }, since: { $ne: null } })
          .toArray(),
      /** Asks, or says yes to being asked; resolves to the row. */
      async add(userId, otherId) {
        const _id = pairKey(userId, otherId);
        const row = {
          _id,
          users: [userId, otherId].sort(),
          from: userId,
          since: null,
          createdAt: new Date(now()),
        };
        try {
          await friends.insertOne(row);
          return row;
        } catch (error) {
          if (error.code !== 11000) throw error;
        }
        // Both asked at the same moment, or the other one did before.
        await friends.updateOne(
          { _id, from: otherId, since: null },
          { $set: { since: new Date(now()) } },
        );
        return friends.findOne({ _id });
      },
      remove: (userId, otherId) =>
        friends.deleteOne({ _id: pairKey(userId, otherId) }),
    },
  };
}
