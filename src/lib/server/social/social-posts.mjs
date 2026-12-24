import {
  AUDIENCES,
  BACKGROUNDS,
  FEELINGS,
  MAX_COMPANIONS,
  MAX_ON_BACKGROUND,
  MAX_POST,
  POST_REACTIONS,
  tagsIn,
} from "../../shared/social.js";
import { accentPattern } from "../../shared/text-match.js";
import {
  chatIdOf,
  choiceOf,
  fail,
  listOf,
  messageIdOf,
  textOf,
} from "../chat/chat-input.mjs";
import { pollOf } from "../chat/chat-messages.mjs";
import {
  countsOf,
  choicesFor,
  limit,
  mentionedIn,
  openPost,
  openStory,
  openViewer,
  pageIdOf,
  peopleOf,
  postIdOf,
  presentPost,
  presentPosts,
  readersOf,
  storyIdOf,
  tell,
  visiblePosts,
} from "./social-context.mjs";
import { fileIdsOf, releaseFiles, withFiles } from "./social-files.mjs";
import { notifyAbout } from "./social-notify.mjs";
import { publicStory } from "./social-stories.mjs";

const PAGE_SIZE = 10;

const reactionOf = (value) =>
  value === null
    ? null
    : choiceOf(value, Object.keys(POST_REACTIONS), "Cảm xúc không hợp lệ.");

/** What a post says, as far as the request alone can tell. */
function contentOf({ text, feeling, background }) {
  const content = {
    text: textOf(text, {
      min: 0,
      max: MAX_POST,
      message: `Bài viết có tối đa ${MAX_POST} ký tự.`,
    }),
    feeling: feeling
      ? choiceOf(feeling, Object.keys(FEELINGS), "Cảm xúc không hợp lệ.")
      : null,
    background: background
      ? choiceOf(background, BACKGROUNDS, "Màu nền không hợp lệ.")
      : null,
  };
  return { ...content, tags: tagsIn(content.text) };
}

/** Coloured backgrounds are for short texts that stand alone. */
const withFittingBackground = (row) =>
  row.background &&
  (!row.text ||
    row.text.length > MAX_ON_BACKGROUND ||
    row.files ||
    row.poll ||
    row.article ||
    row.sharedId)
    ? { ...row, background: null }
    : row;

function assertNotEmpty({ text, feeling, files, poll, article, sharedId }) {
  if (![text, feeling, files, poll, article, sharedId].some(Boolean))
    throw fail("Bài viết chưa có nội dung.");
}

function audienceOf({ groups }, { audience, groupId }) {
  if (audience === "group") {
    if (!groups.has(groupId)) throw fail("Bạn không ở trong nhóm này.", 403);
    return { audience, groupId };
  }
  const choices = Object.keys(AUDIENCES);
  return {
    audience: choiceOf(audience, choices, "Hãy chọn ai xem được bài viết."),
  };
}

/** People the author is with: friends, or ones who are named already. */
function companionsOf({ friends }, value, named = []) {
  const ids = listOf(value ?? [], chatIdOf, {
    min: 0,
    max: MAX_COMPANIONS,
    message: `Chỉ gắn thẻ được tối đa ${MAX_COMPANIONS} người.`,
  });
  if (!ids.every((id) => friends.has(id) || named.includes(id)))
    throw fail("Bạn chỉ gắn thẻ được bạn bè.", 403);
  return ids;
}

/** The part of a blog article that its card shows. */
async function articleOf({ blog }, slug) {
  const post = await blog?.getBySlug(String(slug).slice(0, 200));
  if (!post) throw fail("Không tìm thấy bài viết trên blog.", 404);
  return {
    slug: post.slug,
    title: post.titleVi || post.titleRu,
    titleRu: post.titleRu || post.titleVi,
    level: post.level,
    category: post.categoryLabel,
    categoryRu: post.categoryLabelRu || post.categoryLabel,
  };
}

/** The post to pass on: of one that shares another, the other one. */
async function originalOf(ctx, viewer, id) {
  const { row } = await openPost(ctx, postIdOf(id), viewer);
  return row.sharedId ? (await openPost(ctx, row.sharedId, viewer)).row : row;
}

/** Changes a post and shows its new numbers to everyone who has it open. */
export async function changePost(ctx, viewer, row, update) {
  const changed = await ctx.connection.social.posts.change(row._id, update);
  if (!changed) throw fail("Bài viết này vừa bị xóa.", 404);
  tell(ctx, await readersOf(ctx, viewer, changed), {
    what: "changed",
    post: countsOf(changed),
    people: await peopleOf(ctx, viewer, [ctx.user.id]),
  });
  return changed;
}

/** The numbers of a post for the one who just changed them. */
export const ownCounts = (viewer, row) => ({
  post: {
    ...countsOf(row),
    reactions: choicesFor(viewer, row.reactions),
    ...(row.poll
      ? { poll: { ...row.poll, votes: choicesFor(viewer, row.poll.votes) } }
      : {}),
  },
});

/** Deletes a post with everything that belongs to it. */
export async function removePost(ctx, row) {
  const { connection } = ctx;
  const { social } = connection;
  const withPictures = await social.comments.find({
    postId: row._id,
    "files.0": { $exists: true },
  });
  for (const owner of [row, ...withPictures])
    await releaseFiles(connection, owner);
  await social.comments.remove({ postId: row._id });
  await social.reports.remove({ postId: row._id });
  await social.posts.remove({ _id: row._id });
  if (row.sharedId)
    await social.posts.change(row.sharedId, { $inc: { shares: -1 } });
}

async function openOwn(ctx, id) {
  limit(ctx, "act");
  const found = await openPost(ctx, postIdOf(id));
  if (found.row.authorId !== ctx.user.id)
    throw fail("Bạn chỉ thay đổi được bài viết của mình.", 403);
  return found;
}

/** Puts the user on one of the lists of a post, or takes them off it. */
const listing = (list, name) => async (ctx, body) => {
  limit(ctx, "act");
  const { row } = await openPost(ctx, postIdOf(body.id));
  const isOn = body[name] === true;
  await ctx.connection.social.posts.change(row._id, {
    [isOn ? "$addToSet" : "$pull"]: { [list]: ctx.user.id },
  });
  return { [name]: isOn };
};

/** Which of the visible posts each feed has. */
const FEEDS = {
  all: ({ user, own }) =>
    user
      ? {
          hiddenFor: { $ne: user.id },
          authorId: { $not: { $in: own.muted || [] } },
        }
      : {},
  friends: ({ user, friends }) => ({
    hiddenFor: { $ne: user.id },
    authorId: { $in: [...friends] },
  }),
  saved: ({ user }) => ({ savedBy: user.id }),
  // The pinned post is put before the others.
  user: (viewer, { id }) => ({
    authorId: chatIdOf(id),
    pinned: { $ne: true },
  }),
  group: (viewer, { id }) => ({ audience: "group", groupId: chatIdOf(id) }),
  photos: (viewer, { id }) => ({
    authorId: chatIdOf(id),
    "files.0": { $exists: true },
  }),
  tag: (viewer, { id }) => ({
    tags: tagsIn(`#${id}`)[0] ?? "",
  }),
  find: (viewer, { id }) => ({
    text: {
      $regex: accentPattern(
        textOf(id, { max: 80, message: "Nội dung tìm cần 1–80 ký tự." }),
      ),
      $options: "i",
    },
  }),
};
const FOR_GUESTS = ["all", "user", "photos", "tag", "find"];

export const postActions = {
  async feed(ctx, body) {
    const { posts } = ctx.connection.social;
    const feed = choiceOf(
      body.feed,
      ctx.user ? Object.keys(FEEDS) : FOR_GUESTS,
      "Không tìm thấy danh sách này.",
    );
    const before = pageIdOf(body.before);
    if (feed === "find" && ctx.user) limit(ctx, "search", "Bạn tìm quá nhanh.");
    const viewer = await openViewer(ctx);
    const visible = visiblePosts(viewer);
    const { rows, older } = await posts.page(
      { $and: [visible, FEEDS[feed](viewer, body)] },
      { before, size: PAGE_SIZE },
    );
    const pinned =
      feed === "user" && !before
        ? await posts.find(
            { $and: [visible, { authorId: body.id, pinned: true }] },
            { limit: 1 },
          )
        : [];
    return {
      ...(await presentPosts(ctx, viewer, [...pinned, ...rows])),
      older,
    };
  },

  async post(ctx, body) {
    const { viewer, row } = await openPost(ctx, postIdOf(body.id));
    return presentPost(ctx, viewer, row);
  },

  /** What a chat message points to, with the rights of its reader. */
  async card(ctx, body) {
    if (body.kind !== "story") return postActions.post(ctx, body);
    const { viewer, row } = await openStory(ctx, storyIdOf(body.id));
    return {
      story: publicStory(viewer, row),
      people: await peopleOf(ctx, viewer, [row.authorId]),
    };
  },

  async publish(ctx, body) {
    const { connection, user } = ctx;
    const { social } = connection;
    const ids = fileIdsOf(body.files);
    const content = contentOf(body);
    if (body.poll) content.poll = pollOf(body.poll, user.id);
    limit(ctx, "post", "Bạn đăng bài quá nhanh.");
    const viewer = await openViewer(ctx);
    const original =
      body.shared && (await originalOf(ctx, viewer, body.shared));
    if (original && (ids.length || content.poll || body.article))
      throw fail("Bài chia sẻ không kèm được ảnh, bình chọn hay bài blog.");
    if (body.article)
      content.article = await articleOf(connection, body.article);
    const id = social.newId();
    const row = await withFiles(
      ctx,
      ids,
      { kind: "post", id },
      async (files) => {
        const next = withFittingBackground({
          _id: id,
          authorId: user.id,
          ...content,
          ...audienceOf(viewer, body),
          companions: companionsOf(viewer, body.companions),
          ...(files ? { files } : {}),
          ...(original ? { sharedId: original._id } : {}),
          comments: 0,
          shares: 0,
          createdAt: new Date(ctx.now()),
        });
        assertNotEmpty(next);
        await social.posts.add(next);
        return next;
      },
    );

    const readers = await readersOf(ctx, viewer, row);
    tell(ctx, readers, {
      what: "post",
      id,
      by: user.id,
      groupId: row.groupId ?? null,
    });
    if (original) {
      await changePost(ctx, viewer, original, { $inc: { shares: 1 } });
      await notifyAbout(ctx, row, [original.authorId], "share", { readers });
    }
    await notifyAbout(ctx, row, row.companions, "tag", { readers });
    const mentioned = mentionedIn(row.text, viewer.users)
      .map((other) => other.id)
      .filter((other) => !row.companions.includes(other));
    await notifyAbout(ctx, row, mentioned, "mention", { readers });
    return presentPost(ctx, viewer, row);
  },

  async edit(ctx, body) {
    const { posts } = ctx.connection.social;
    const { viewer, row } = await openOwn(ctx, body.id);
    const before = await readersOf(ctx, viewer, row);
    const { text, feeling, background, audience } = { ...row, ...body };
    const changes = {
      ...contentOf({ text, feeling, background }),
      companions: companionsOf(
        viewer,
        body.companions ?? row.companions,
        row.companions,
      ),
      // A post in a group stays there.
      ...(row.audience === "group" ? {} : audienceOf(viewer, { audience })),
    };
    if (changes.text !== row.text) changes.editedAt = new Date(ctx.now());
    const next = withFittingBackground({ ...row, ...changes });
    assertNotEmpty(next);
    const changed = await posts.change(row._id, {
      $set: { ...changes, background: next.background },
    });
    if (!changed) throw fail("Bài viết này vừa bị xóa.", 404);
    // Some may no longer see it, and find that out by loading it again.
    const readers = await readersOf(ctx, viewer, changed);
    tell(ctx, new Set([...before, ...readers]), {
      what: "edited",
      id: row._id,
    });
    return presentPost(ctx, viewer, changed);
  },

  /** Authors delete their posts; moderators take down the ones of others. */
  async delete(ctx, body) {
    const { viewer, row } = await openPost(ctx, postIdOf(body.id));
    const isOwn = row.authorId === ctx.user.id;
    if (!isOwn && !viewer.isModerator)
      throw fail("Bạn chỉ xóa được bài viết của mình.", 403);
    const readers = await readersOf(ctx, viewer, row);
    await removePost(ctx, row);
    tell(ctx, readers, { what: "removed", id: row._id });
    if (!isOwn) await notifyAbout(ctx, row, [row.authorId], "removed");
    return { deleted: true };
  },

  async react(ctx, body) {
    const emoji = reactionOf(body.emoji);
    limit(ctx, "act");
    const { viewer, row } = await openPost(ctx, postIdOf(body.id));
    const path = `reactions.${ctx.user.id}`;
    const changed = await changePost(
      ctx,
      viewer,
      row,
      emoji ? { $set: { [path]: emoji } } : { $unset: { [path]: "" } },
    );
    if (emoji && !row.reactions?.[ctx.user.id]) {
      const { [row.authorId]: own, ...others } = changed.reactions;
      await notifyAbout(ctx, row, [row.authorId], "react", {
        data: { emoji, count: Object.keys(others).length },
        replaces: true,
      });
    }
    return ownCounts(viewer, changed);
  },

  async vote(ctx, body) {
    const wanted = listOf(body.options, messageIdOf, {
      min: 0,
      max: 20,
      message: "Lựa chọn không hợp lệ.",
    });
    limit(ctx, "act");
    const { viewer, row } = await openPost(ctx, postIdOf(body.id));
    const { options = [], multiple } = row.poll || {};
    if (
      (!multiple && wanted.length > 1) ||
      !wanted.every((id) => options.some((option) => option.id === id))
    )
      throw fail("Lựa chọn không hợp lệ.");
    const path = `poll.votes.${ctx.user.id}`;
    const changed = await changePost(
      ctx,
      viewer,
      row,
      wanted.length ? { $set: { [path]: wanted } } : { $unset: { [path]: "" } },
    );
    return ownCounts(viewer, changed);
  },

  save: listing("savedBy", "saved"),
  hide: listing("hiddenFor", "hidden"),
  quiet: listing("quietFor", "quiet"),

  /** Keeps one post of the user at the top of their wall. */
  async pin(ctx, body) {
    const { posts } = ctx.connection.social;
    const { row } = await openOwn(ctx, body.id);
    const pinned = body.pinned === true;
    const old = await posts.find({ authorId: ctx.user.id, pinned: true });
    for (const { _id } of old)
      await posts.change(_id, { $unset: { pinned: "" } });
    if (pinned) await posts.change(row._id, { $set: { pinned } });
    return { pinned };
  },

  async "lock-comments"(ctx, body) {
    const { viewer, row } = await openOwn(ctx, body.id);
    const commentsOff = body.locked === true;
    await ctx.connection.social.posts.change(row._id, {
      $set: { commentsOff },
    });
    tell(ctx, await readersOf(ctx, viewer, row), {
      what: "edited",
      id: row._id,
    });
    return { locked: commentsOff };
  },
};
