import { MAX_INTRO } from "../../shared/social.js";
import { chatIdOf, fail, textOf } from "../chat/chat-input.mjs";
import { settingActions } from "../chat/chat-settings.mjs";
import { firstIdAt } from "../db/time-ids.mjs";
import {
  limit,
  openViewer,
  peopleOf,
  tell,
  visiblePosts,
} from "./social-context.mjs";
import { fileIdsOf } from "./social-files.mjs";
import { notifyPerson } from "./social-notify.mjs";

const TAG_DAYS = 30;
const TAG_POSTS = 300;
const TOP_TAGS = 8;
const MAX_PHOTOS = 9;

/** What was written about lately, the most frequent first. */
async function popularTags({ connection, now }, viewer) {
  const since = firstIdAt(now() - TAG_DAYS * 24 * 60 * 60 * 1000);
  const rows = await connection.social.posts.find(
    {
      $and: [
        visiblePosts(viewer),
        { _id: { $gt: since }, "tags.0": { $exists: true } },
      ],
    },
    { limit: TAG_POSTS, fields: { tags: 1 } },
  );
  const counts = new Map();
  for (const tag of rows.flatMap((row) => row.tags))
    counts.set(tag, (counts.get(tag) || 0) + 1);
  return [...counts]
    .sort(([a, m], [b, n]) => n - m || a.localeCompare(b))
    .slice(0, TOP_TAGS)
    .map(([tag, count]) => ({ tag, count }));
}

/** How many friends the user has in common with others, by their id. */
async function mutualFriends({ social }, { user, friends }) {
  const counts = new Map();
  if (!friends.size) return counts;
  const rows = await social.friends.among([...friends]);
  for (const { users } of rows)
    for (const [id, other] of [users, users.toReversed()])
      if (friends.has(other) && id !== user.id)
        counts.set(id, (counts.get(id) || 0) + 1);
  return counts;
}

/** Another person that the user can find, or an error. */
async function openPerson(ctx, value) {
  const id = chatIdOf(value);
  const viewer = await openViewer(ctx);
  if (!viewer.authors.has(id))
    throw fail("Không tìm thấy trang cá nhân này.", 404);
  return { id, viewer };
}
async function openOther(ctx, value) {
  limit(ctx, "act");
  const found = await openPerson(ctx, value);
  if (found.id === ctx.user.id)
    throw fail("Bạn không làm việc này với chính mình được.");
  return found;
}

/** Both people load again who they know. */
const tellBoth = (ctx, id) =>
  tell(ctx, new Set([ctx.user.id, id]), { what: "people" });

export const peopleActions = {
  /** Who the user knows here and can meet. */
  async home(ctx) {
    const { connection, user } = ctx;
    const { social } = connection;
    await social.people.join(user.id);
    const viewer = await openViewer(ctx);
    const { friends, incoming, outgoing, authors, own } = viewer;
    const [listed, mutual, tags, reports] = await Promise.all([
      social.people.listed(),
      mutualFriends(connection, viewer),
      popularTags(ctx, viewer),
      viewer.isModerator ? social.reports.count({}) : 0,
    ]);
    const joined = new Map(listed.map((row) => [row._id, row.joinedAt]));
    const known = [user.id, ...friends, ...incoming, ...outgoing];
    const people = await peopleOf(ctx, viewer, [
      ...known,
      ...[...joined.keys()].filter((id) => authors.has(id)),
      ...viewer.blockedByOwn,
    ]);
    return {
      me: {
        id: user.id,
        intro: own.intro || "",
        cover: own.cover || null,
        unlisted: !!own.unlisted,
        muted: own.muted || [],
        moderator: viewer.isModerator,
      },
      people: people.map((person) => ({
        ...person,
        mutual: mutual.get(person.id) || 0,
        // Only those who are here are suggested as friends.
        joinedAt: joined.get(person.id) || null,
      })),
      friends: [...friends],
      incoming: [...incoming],
      outgoing: [...outgoing],
      blocked: viewer.blockedByOwn,
      tags,
      reports,
    };
  },

  /** The wall of a person; visitors see those who have public posts. */
  async profile(ctx, body) {
    const { social } = ctx.connection;
    const { id, viewer } = await openPerson(ctx, body.id);
    const { user, authors } = viewer;
    const visible = { $and: [visiblePosts(viewer), { authorId: id }] };
    const [own, friendships, posts, withPictures] = await Promise.all([
      social.people.get(id),
      user ? social.friends.of(id) : [],
      social.posts.count(visible),
      social.posts.find(
        { $and: [visible, { "files.0": { $exists: true } }] },
        { limit: MAX_PHOTOS },
      ),
    ]);
    if (!user && !posts) throw fail("Không tìm thấy trang cá nhân này.", 404);
    const friends = friendships
      .filter((row) => row.since)
      .map((row) => row.users.find((other) => other !== id))
      .filter((other) => authors.has(other));
    const people = await peopleOf(ctx, viewer, [id, ...friends]);
    return {
      profile: {
        ...people.find((person) => person.id === id),
        intro: own?.intro || "",
        cover: user ? own?.cover || null : null,
        joinedAt: own?.joinedAt || null,
        posts,
        friends,
        photos: withPictures
          .flatMap((row) =>
            row.files.map((file) => ({ ...file, post: row._id })),
          )
          .slice(0, MAX_PHOTOS),
      },
      people,
    };
  },

  /** Asks to be friends, or says yes to that. */
  async befriend(ctx, body) {
    const { id } = await openOther(ctx, body.id);
    const { user, connection } = ctx;
    const known = await connection.social.friends.of(user.id);
    const before = known.find((row) => row.users.includes(id));
    if (before && (before.since || before.from === user.id))
      return { friends: !!before.since };
    const { since } = await connection.social.friends.add(user.id, id);
    tellBoth(ctx, id);
    await notifyPerson(ctx, id, since ? "friend_yes" : "friend_ask");
    return { friends: !!since };
  },

  /** Ends a friendship, or takes back or turns down a request. */
  async unfriend(ctx, body) {
    const { id } = await openOther(ctx, body.id);
    await ctx.connection.social.friends.remove(ctx.user.id, id);
    tellBoth(ctx, id);
    return { friends: false };
  },

  /** Whether posts and stories of a person show up by themselves. */
  async follow(ctx, body) {
    const { id } = await openOther(ctx, body.id);
    const following = body.following === true;
    await ctx.connection.social.people.change(ctx.user.id, {
      [following ? "$pull" : "$addToSet"]: { muted: id },
    });
    tell(ctx, [ctx.user.id], { what: "people" });
    return { following };
  },

  /** The same block as in the chat: neither sees or writes to the other. */
  async block(ctx, body) {
    const id = chatIdOf(body.id);
    if (id === ctx.user.id) throw fail("Bạn không chặn chính mình được.");
    const { blocked } = await settingActions.block(ctx, {
      with: id,
      blocked: body.blocked,
    });
    if (blocked) await ctx.connection.social.friends.remove(ctx.user.id, id);
    tellBoth(ctx, id);
    return { blocked };
  },

  async "save-profile"(ctx, body) {
    const { user, connection } = ctx;
    const { files, people } = connection.social;
    const intro = textOf(body.intro, {
      min: 0,
      max: MAX_INTRO,
      message: `Lời giới thiệu có tối đa ${MAX_INTRO} ký tự.`,
    });
    limit(ctx, "act");
    const update = { intro, unlisted: body.unlisted === true };
    // Undefined keeps the picture and null removes it.
    if (body.cover !== undefined) {
      const ids = fileIdsOf(body.cover ? [body.cover] : [], 1);
      const [file] = ids.length ? await files.pending(ids, user.id) : [];
      if (file && file.kind !== "image")
        throw fail("Ảnh bìa phải là một tệp ảnh.");
      if (file) await files.attach(ids, { kind: "cover", messageId: user.id });
      const old = (await people.get(user.id))?.cover;
      update.cover = file?.id || null;
      if (old) await files.release([old], user.id);
    }
    await people.change(user.id, { $set: update });
    tell(ctx, [user.id], { what: "people" });
    return { saved: true };
  },
};
