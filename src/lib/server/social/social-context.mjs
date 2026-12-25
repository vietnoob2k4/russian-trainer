import { hasPermissions } from "../../shared/permissions.js";
import { fail, messageIdOf } from "../chat/chat-input.mjs";

export const postIdOf = (value) => messageIdOf(value, "Bài viết không hợp lệ.");
export const commentIdOf = (value) =>
  messageIdOf(value, "Bình luận không hợp lệ.");
export const storyIdOf = (value) => messageIdOf(value, "Tin không hợp lệ.");
export const pageIdOf = (value) =>
  value === undefined || value === null
    ? undefined
    : messageIdOf(value, "Trang không hợp lệ.");

/** Counts one more action of this kind and refuses when it is too many. */
export function limit(ctx, kind, message = "Bạn thao tác quá nhanh.") {
  if (ctx.limited(kind)) throw fail(`${message} Hãy chờ một phút.`, 429);
}

/**
 * Friends, blocks and groups of one person. Blocks and groups are the ones of
 * the chat: whoever is blocked there does not show up here either.
 */
async function relationsOf({ chat, social }, userId) {
  const [conversations, friendships] = await Promise.all([
    chat.conversationsOf(userId),
    social.friends.of(userId),
  ]);
  const otherIn = (ids) => ids.find((id) => id !== userId);
  const isBlocking = (row) => row.kind !== "group" && row.blockedBy?.length;
  const blocks = conversations.filter(isBlocking);
  const blocked = new Set(blocks.map((row) => otherIn(row.participants)));
  const choose = (test) =>
    new Set(
      friendships
        .filter(test)
        .map((row) => otherIn(row.users))
        .filter((id) => !blocked.has(id)),
    );
  return {
    /** Either of the two blocked the other. */
    blocked,
    blockedByOwn: blocks
      .filter((row) => row.blockedBy.includes(userId))
      .map((row) => otherIn(row.participants)),
    friends: choose((row) => row.since),
    incoming: choose((row) => !row.since && row.from !== userId),
    outgoing: choose((row) => !row.since && row.from === userId),
    groups: new Map(
      conversations
        .filter((row) => row.kind === "group")
        .map((row) => [row._id, row]),
    ),
  };
}

const NOBODY = {
  blocked: new Set(),
  blockedByOwn: [],
  friends: new Set(),
  incoming: new Set(),
  outgoing: new Set(),
  groups: new Map(),
};

/** Who is asking, who everyone else is, and how they stand to each other. */
export async function openViewer({ connection, user }) {
  const [users, own, relations] = await Promise.all([
    connection.accounts.listUsers(),
    user ? connection.social.people.get(user.id) : null,
    user ? relationsOf(connection, user.id) : NOBODY,
  ]);
  const isShown = ({ id, disabled }) => !disabled && !relations.blocked.has(id);
  return {
    user,
    users,
    own: own || {},
    ...relations,
    // Groups live in the chat, so they need the right to use it.
    groups: hasPermissions(user, ["CHAT_USE"]) ? relations.groups : new Map(),
    /** Ids of the people whose posts and comments the viewer can find. */
    authors: new Set(users.filter(isShown).map(({ id }) => id)),
    isModerator: hasPermissions(user, ["SOCIAL_MODERATE"]),
  };
}

/** The condition for posts that a viewer may see; `canSee` says the same. */
export function visiblePosts({ user, authors, friends, groups }) {
  const from = { authorId: { $in: [...authors] } };
  if (!user) return { ...from, audience: "public" };
  return {
    ...from,
    $or: [
      { authorId: user.id },
      { audience: { $in: ["public", "members"] } },
      { audience: "friends", authorId: { $in: [...friends] } },
      { audience: "group", groupId: { $in: [...groups.keys()] } },
    ],
  };
}

function canSee(viewer, { authorId, audience, groupId, reported }) {
  const { user, authors, friends, groups, isModerator } = viewer;
  if (user && authorId === user.id) return true;
  // Whoever has to decide about a report must be able to read the post.
  if (isModerator && reported) return true;
  if (!authors.has(authorId)) return false;
  if (audience === "public") return true;
  if (!user) return false;
  return (
    audience === "members" ||
    (audience === "friends" && friends.has(authorId)) ||
    (audience === "group" && groups.has(groupId))
  );
}

export function canSeeStory({ user, authors, friends }, row, now) {
  if (!row || row.expiresAt.getTime() <= now) return false;
  if (row.authorId === user.id) return true;
  return (
    authors.has(row.authorId) &&
    (row.audience === "members" || friends.has(row.authorId))
  );
}

/** A post that the viewer may see, or an error that does not say which. */
export async function openPost(ctx, id) {
  const [viewer, row] = await Promise.all([
    openViewer(ctx),
    ctx.connection.social.posts.get(id),
  ]);
  if (!row || !canSee(viewer, row))
    throw fail("Bài viết không còn hoặc bạn không xem được.", 404);
  return { viewer, row };
}

export async function openStory(ctx, id) {
  const [viewer, row] = await Promise.all([
    openViewer(ctx),
    ctx.connection.social.stories.get(id),
  ]);
  if (!canSeeStory(viewer, row, ctx.now()))
    throw fail("Tin đã hết hạn hoặc bạn không xem được.", 404);
  return { viewer, row };
}

/** What a chat message points to, as long as its sender can see it. */
export async function sharedOf(ctx, value) {
  const { kind, id } = value || {};
  if (kind === "post") await openPost(ctx, postIdOf(id));
  else if (kind === "story") await openStory(ctx, storyIdOf(id));
  else throw fail("Nội dung chia sẻ không hợp lệ.");
  return { kind, id };
}

/**
 * What each person chose. Visitors only learn how many there were, so the ids
 * are replaced; blocked people are left out.
 */
export function choicesFor({ user, authors }, choices = {}) {
  if (!user)
    return Object.fromEntries(Object.values(choices).map((v, i) => [i, v]));
  return Object.fromEntries(
    Object.entries(choices).filter(([id]) => authors.has(id)),
  );
}

// Parts that only some posts have; they are shown as they are stored.
const PARTS = ["files", "background", "feeling", "article", "groupId"];
const FLAGS = ["pinned", "commentsOff"];

function publicPost(viewer, row) {
  const { user } = viewer;
  const post = {
    id: row._id,
    by: row.authorId,
    text: row.text,
    audience: row.audience,
    createdAt: row.createdAt,
    comments: row.comments,
    shares: row.shares,
    reactions: choicesFor(viewer, row.reactions),
  };
  for (const part of PARTS) if (row[part] !== undefined) post[part] = row[part];
  for (const flag of FLAGS) if (row[flag]) post[flag] = true;
  if (row.editedAt) post.edited = true;
  if (row.poll)
    post.poll = { ...row.poll, votes: choicesFor(viewer, row.poll.votes) };
  if (!user) return post;
  if (row.companions?.length)
    post.companions = row.companions.filter((id) => viewer.authors.has(id));
  if (row.savedBy?.includes(user.id)) post.saved = true;
  if (row.quietFor?.includes(user.id)) post.quiet = true;
  return post;
}

const peopleIn = ({ by, companions = [], reactions, poll }) => [
  by,
  ...companions,
  ...Object.keys(reactions),
  ...Object.keys(poll?.votes || {}),
];

/** Names and pictures of the people that an answer is about. */
export async function peopleOf({ connection }, { user, users }, ids) {
  const wanted = new Set(ids);
  const found = users.filter(({ id }) => wanted.has(id));
  const targetIds = found.map(({ id }) => id);
  const avatarDetails = connection.profile?.avatarDetailsOf
    ? await connection.profile.avatarDetailsOf(targetIds)
    : null;
  const avatars = avatarDetails
    ? null
    : (await connection.profile?.avatarsOf?.(targetIds)) || new Map();
  return found.map(({ id, username, roles }) => {
    const detail = avatarDetails?.get(id);
    return {
      id,
      username,
      avatar: detail ? detail.avatarUrl || null : avatars?.get(id) || null,
      avatarFrame: detail?.avatarFrame || "none",
      ...(user ? { roles } : {}),
    };
  });
}

/** Rows as the viewer gets them, with the posts that they pass on. */
export async function presentPosts(ctx, viewer, rows) {
  const { posts } = ctx.connection.social;
  const wanted = rows.map((row) => row.sharedId).filter(Boolean);
  const found = wanted.length ? await posts.find({ _id: { $in: wanted } }) : [];
  const originals = new Map(
    found
      .filter((row) => canSee(viewer, row))
      .map((row) => [row._id, publicPost(viewer, row)]),
  );
  const shown = rows.map((row) => ({
    ...publicPost(viewer, row),
    // Null when the post is gone, or not for this reader.
    ...(row.sharedId ? { shared: originals.get(row.sharedId) || null } : {}),
  }));
  const ids = shown.flatMap((post) =>
    post.shared
      ? [...peopleIn(post), ...peopleIn(post.shared)]
      : peopleIn(post),
  );
  return { posts: shown, people: await peopleOf(ctx, viewer, ids) };
}

export async function presentPost(ctx, viewer, row) {
  const { posts, people } = await presentPosts(ctx, viewer, [row]);
  return { post: posts[0], people };
}

/**
 * Ids of everyone who may see a post, for telling them about it. People whom
 * the viewer or the author blocks are not among them.
 */
export async function readersOf({ connection }, viewer, row) {
  const { authorId, audience, groupId } = row;
  if (audience === "private") return new Set([authorId]);
  const author =
    authorId === viewer.user.id
      ? viewer
      : await relationsOf(connection, authorId);
  const group =
    audience === "group" ? await connection.chat.conversation(groupId) : null;
  const isReader = (id) =>
    id === authorId ||
    (!author.blocked.has(id) &&
      (audience !== "friends" || author.friends.has(id)) &&
      (audience !== "group" || !!group?.participants.includes(id)));
  return new Set([...viewer.authors].filter(isReader));
}

/** Sends an event to everyone in `readers`. */
export function tell({ hub }, readers, event) {
  for (const id of readers) hub.send(id, "social", event);
}

/** The numbers of a post, for the cards that are open somewhere. */
export const countsOf = (row) => ({
  id: row._id,
  comments: row.comments,
  shares: row.shares,
  reactions: row.reactions || {},
  ...(row.poll ? { poll: row.poll } : {}),
});

/** People whose `@name` is in the text. */
export function mentionedIn(text, users) {
  if (!text?.includes("@")) return [];
  return users.filter(({ username }) =>
    new RegExp(
      `(?<![\\w.-])@${username.replace(/[.\\-]/g, "\\$&")}(?![\\w-]|\\.\\w)`,
      "i",
    ).test(text),
  );
}
