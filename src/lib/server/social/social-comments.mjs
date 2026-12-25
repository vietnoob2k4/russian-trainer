import { STICKERS } from "../../shared/chat.js";
import { MAX_COMMENT, POST_REACTIONS, titleOf } from "../../shared/social.js";
import { choiceOf, fail, textOf } from "../http/input.mjs";
import {
  choicesFor,
  commentIdOf,
  limit,
  mentionedIn,
  openPost,
  pageIdOf,
  peopleOf,
  postIdOf,
  readersOf,
  tell,
} from "./social-context.mjs";
import { fileIdsOf, releaseFiles, withFiles } from "./social-files.mjs";
import { notifyAbout } from "./social-notify.mjs";
import { changePost, ownCounts } from "./social-posts.mjs";

const PAGE_SIZE = 10;

export function publicComment(viewer, row) {
  const comment = {
    id: row._id,
    post: row.postId,
    parent: row.parentId,
    by: row.authorId,
    text: row.text,
    createdAt: row.createdAt,
    replies: row.replies,
    reactions: choicesFor(viewer, row.reactions),
  };
  for (const part of ["sticker", "files"])
    if (row[part]) comment[part] = row[part];
  if (row.editedAt) comment.edited = true;
  return comment;
}

const peopleIn = ({ by, reactions }) => [by, ...Object.keys(reactions)];

function contentOf(body, hasPicture) {
  if (body.sticker !== undefined)
    return {
      text: "",
      sticker: choiceOf(body.sticker, STICKERS, "Nhãn dán không hợp lệ."),
    };
  return {
    text: textOf(body.text, {
      min: hasPicture ? 0 : 1,
      max: MAX_COMMENT,
      message: `Bình luận cần 1–${MAX_COMMENT} ký tự.`,
    }),
  };
}

/** A comment on a post that the user may see. */
async function openComment(ctx, value) {
  const id = commentIdOf(value);
  const comment = await ctx.connection.social.comments.get(id);
  if (!comment) throw fail("Bình luận này không còn nữa.", 404);
  return { comment, ...(await openPost(ctx, comment.postId)) };
}

/** Shows a comment as it is now to everyone who can see the post. */
async function showChange(ctx, viewer, post, comment, isNew = false) {
  const event = {
    what: "comment",
    isNew,
    comment: publicComment(viewer, comment),
    people: await peopleOf(ctx, viewer, [comment.authorId, ctx.user.id]),
  };
  const readers = await readersOf(ctx, viewer, post);
  tell(ctx, readers, event);
  return { readers, answer: event };
}

/** Deletes a comment, with its answers if it has any; resolves to the post. */
export async function removeComment(ctx, viewer, post, comment) {
  const { connection } = ctx;
  const { social } = connection;
  const answers = await social.comments.find({
    postId: post._id,
    parentId: comment._id,
  });
  await Promise.all(
    [comment, ...answers].map((row) => releaseFiles(connection, row)),
  );
  await social.comments.remove({
    postId: post._id,
    $or: [{ _id: comment._id }, { parentId: comment._id }],
  });
  await social.reports.close(
    post._id,
    [comment, ...answers].map((row) => row._id),
  );
  if (comment.parentId)
    await social.comments.change(comment.parentId, { $inc: { replies: -1 } });
  const changed = await changePost(ctx, viewer, post, {
    $inc: { comments: -1 - answers.length },
  });
  tell(ctx, await readersOf(ctx, viewer, changed), {
    what: "comment-removed",
    id: comment._id,
    post: post._id,
    parent: comment.parentId,
  });
  return changed;
}

export const commentActions = {
  /**
   * The newest comments of a post, or answers to one of them, oldest first.
   * `focus` is one that has to be among them: for an answer, the comment that
   * it belongs to.
   */
  async comments(ctx, body) {
    const { comments } = ctx.connection.social;
    const parentId = body.parent ? commentIdOf(body.parent) : null;
    const before = pageIdOf(body.before);
    const focus = body.focus && (await comments.get(commentIdOf(body.focus)));
    const { viewer, row } = await openPost(ctx, postIdOf(body.post));
    const visible = {
      postId: row._id,
      authorId: { $in: [...viewer.authors] },
    };
    const { rows, older } = await comments.page(
      { ...visible, parentId },
      { before, size: PAGE_SIZE },
    );
    const wanted = focus?.postId === row._id && (focus.parentId || focus._id);
    if (wanted && !rows.some(({ _id }) => _id === wanted))
      rows.push(...(await comments.find({ ...visible, _id: wanted })));
    const shown = rows.reverse().map((item) => publicComment(viewer, item));
    return {
      comments: shown,
      older,
      ...(wanted ? { focus: { id: focus._id, parent: focus.parentId } } : {}),
      people: await peopleOf(ctx, viewer, shown.flatMap(peopleIn)),
    };
  },

  async comment(ctx, body) {
    const { user, connection } = ctx;
    const { comments, newId } = connection.social;
    const ids = fileIdsOf(body.files, 1);
    const content = contentOf(body, ids.length > 0);
    limit(ctx, "comment", "Bạn bình luận quá nhanh.");
    const { viewer, row: post } = await openPost(ctx, postIdOf(body.post));
    if (post.commentsOff && post.authorId !== user.id)
      throw fail("Tác giả đã tắt bình luận cho bài viết này.", 403);
    const answered = body.parent
      ? await comments.get(commentIdOf(body.parent))
      : null;
    if (body.parent && answered?.postId !== post._id)
      throw fail("Bình luận bạn trả lời không còn nữa.", 404);
    // There is one level of answers: an answer to an answer stands beside it.
    const parentId = answered ? answered.parentId || answered._id : null;
    const id = newId();
    const comment = await withFiles(
      ctx,
      ids,
      { kind: "comment", id },
      async (files) => {
        const row = {
          _id: id,
          postId: post._id,
          parentId,
          authorId: user.id,
          ...content,
          ...(files ? { files } : {}),
          replies: 0,
          createdAt: new Date(ctx.now()),
        };
        await comments.add(row);
        return row;
      },
    );
    if (parentId) await comments.change(parentId, { $inc: { replies: 1 } });
    const changed = await changePost(ctx, viewer, post, {
      $inc: { comments: 1 },
    });
    const { readers, answer } = await showChange(
      ctx,
      viewer,
      post,
      comment,
      true,
    );

    // Everyone hears of a comment once, for the reason closest to them.
    const told = new Set();
    const text = titleOf(comment, "vi-ru");
    for (const [kind, userIds] of [
      ["mention", mentionedIn(comment.text, viewer.users).map((o) => o.id)],
      ["reply", answered ? [answered.authorId] : []],
      ["comment", [post.authorId]],
    ]) {
      const left = userIds.filter((userId) => !told.has(userId));
      for (const userId of left) told.add(userId);
      await notifyAbout(ctx, post, left, kind, {
        readers,
        data: { comment: id, text },
      });
    }
    return { ...answer, ...ownCounts(viewer, changed) };
  },

  async "edit-comment"(ctx, body) {
    limit(ctx, "act");
    const { viewer, row, comment } = await openComment(ctx, body.id);
    if (comment.authorId !== ctx.user.id || comment.sticker)
      throw fail("Bạn chỉ sửa được bình luận của mình.", 403);
    const { text } = contentOf({ text: body.text }, !!comment.files);
    const changed = await ctx.connection.social.comments.change(comment._id, {
      $set: { text, editedAt: new Date(ctx.now()) },
    });
    if (!changed) throw fail("Bình luận này không còn nữa.", 404);
    return (await showChange(ctx, viewer, row, changed)).answer;
  },

  /** For who wrote it, whose post it is on, and moderators. */
  async "delete-comment"(ctx, body) {
    const { viewer, row, comment } = await openComment(ctx, body.id);
    const mayDelete =
      viewer.isModerator ||
      [comment.authorId, row.authorId].includes(ctx.user.id);
    if (!mayDelete) throw fail("Bạn không xóa được bình luận này.", 403);
    return ownCounts(viewer, await removeComment(ctx, viewer, row, comment));
  },

  async "react-comment"(ctx, body) {
    const emoji =
      body.emoji === null
        ? null
        : choiceOf(
            body.emoji,
            Object.keys(POST_REACTIONS),
            "Cảm xúc không hợp lệ.",
          );
    limit(ctx, "act");
    const { user, connection } = ctx;
    const { viewer, row, comment } = await openComment(ctx, body.id);
    const path = `reactions.${user.id}`;
    const changed = await connection.social.comments.change(
      comment._id,
      emoji ? { $set: { [path]: emoji } } : { $unset: { [path]: "" } },
    );
    if (!changed) throw fail("Bình luận này không còn nữa.", 404);
    const { readers, answer } = await showChange(ctx, viewer, row, changed);
    if (emoji && !comment.reactions?.[user.id])
      await notifyAbout(ctx, row, [comment.authorId], "comment_react", {
        readers,
        data: {
          comment: comment._id,
          title: titleOf(comment, "vi-ru"),
          titleRu: titleOf(comment, "ru"),
          emoji,
        },
      });
    return answer;
  },
};
