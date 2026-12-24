import {
  BACKGROUNDS,
  MAX_STORIES,
  MAX_STORY,
  POST_REACTIONS,
  STORY_AUDIENCES,
  STORY_MS,
} from "../../shared/social.js";
import { choiceOf, fail, textOf } from "../chat/chat-input.mjs";
import {
  canSeeStory,
  limit,
  openStory,
  openViewer,
  peopleOf,
  storyIdOf,
  tell,
} from "./social-context.mjs";
import { fileIdsOf, releaseFiles, withFiles } from "./social-files.mjs";
import { notifyPerson } from "./social-notify.mjs";

/** Only the author learns who has seen a story. */
export function publicStory({ user, authors }, row) {
  const isOwn = row.authorId === user.id;
  const { views = {}, reactions = {} } = row;
  return {
    id: row._id,
    by: row.authorId,
    text: row.text,
    background: row.background,
    file: row.files?.[0] || null,
    audience: row.audience,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    seen: isOwn || !!views[user.id],
    reaction: reactions[user.id] || null,
    ...(isOwn
      ? {
          views: Object.keys(views)
            .filter((id) => authors.has(id))
            .map((id) => ({ by: id, emoji: reactions[id] || null })),
        }
      : {}),
  };
}

/** Everyone who may see the stories of the user. */
const readersOf = ({ user, authors, friends }, audience) =>
  audience === "friends" ? new Set([user.id, ...friends]) : new Set(authors);

export const storyActions = {
  /** Every story there is for the user, oldest first. */
  async stories(ctx) {
    const viewer = await openViewer(ctx);
    const muted = viewer.own.muted || [];
    const rows = await ctx.connection.social.stories.find(
      {
        authorId: { $in: [...viewer.authors] },
        expiresAt: { $gt: new Date(ctx.now()) },
      },
      { sort: { _id: 1 } },
    );
    const shown = rows
      .filter((row) => canSeeStory(viewer, row, ctx.now()))
      .filter((row) => !muted.includes(row.authorId))
      .map((row) => publicStory(viewer, row));
    const ids = shown.flatMap(({ by, views = [] }) => [
      by,
      ...views.map((view) => view.by),
    ]);
    return { stories: shown, people: await peopleOf(ctx, viewer, ids) };
  },

  async "story-add"(ctx, body) {
    const { user, connection } = ctx;
    const { stories, newId } = connection.social;
    const ids = fileIdsOf(body.files, 1);
    const text = textOf(body.text, {
      min: ids.length ? 0 : 1,
      max: MAX_STORY,
      message: `Tin cần 1–${MAX_STORY} ký tự.`,
    });
    const audience = choiceOf(
      body.audience,
      STORY_AUDIENCES,
      "Hãy chọn ai xem được tin.",
    );
    const background = choiceOf(
      body.background,
      BACKGROUNDS,
      "Màu nền không hợp lệ.",
    );
    limit(ctx, "post", "Bạn đăng tin quá nhanh.");
    const viewer = await openViewer(ctx);
    const time = ctx.now();
    const active = await stories.count({
      authorId: user.id,
      expiresAt: { $gt: new Date(time) },
    });
    if (active >= MAX_STORIES)
      throw fail(`Mỗi người có tối đa ${MAX_STORIES} tin trong 24 giờ.`, 409);
    const id = newId();
    const row = await withFiles(ctx, ids, { kind: "story", id }, (files) => {
      const story = {
        _id: id,
        authorId: user.id,
        text,
        background,
        audience,
        ...(files ? { files } : {}),
        createdAt: new Date(time),
        expiresAt: new Date(time + STORY_MS),
      };
      return stories.add(story).then(() => story);
    });
    tell(ctx, readersOf(viewer, audience), { what: "stories" });
    return { story: publicStory(viewer, row) };
  },

  async "story-seen"(ctx, body) {
    const { row } = await openStory(ctx, storyIdOf(body.id));
    const { user, connection } = ctx;
    if (row.authorId !== user.id && !row.views?.[user.id])
      await connection.social.stories.change(row._id, {
        $set: { [`views.${user.id}`]: new Date(ctx.now()) },
      });
    return { seen: true };
  },

  async "story-react"(ctx, body) {
    const emoji = choiceOf(
      body.emoji,
      Object.keys(POST_REACTIONS),
      "Cảm xúc không hợp lệ.",
    );
    limit(ctx, "act");
    const { row } = await openStory(ctx, storyIdOf(body.id));
    const { user, connection } = ctx;
    if (row.authorId === user.id)
      throw fail("Bạn không thả cảm xúc cho tin của mình được.");
    await connection.social.stories.change(row._id, {
      $set: {
        [`reactions.${user.id}`]: emoji,
        [`views.${user.id}`]: new Date(ctx.now()),
      },
    });
    await notifyPerson(ctx, row.authorId, "story_react", {
      story: row._id,
      emoji,
      text: row.text,
    });
    return { reaction: emoji };
  },

  async "story-delete"(ctx, body) {
    const { viewer, row } = await openStory(ctx, storyIdOf(body.id));
    const isOwn = row.authorId === ctx.user.id;
    if (!isOwn && !viewer.isModerator)
      throw fail("Bạn chỉ xóa được tin của mình.", 403);
    await releaseFiles(ctx.connection, row);
    await ctx.connection.social.stories.remove({ _id: row._id });
    // Whoever cannot see it learns only that something changed.
    tell(ctx, viewer.authors, { what: "stories" });
    return { deleted: true };
  },
};
