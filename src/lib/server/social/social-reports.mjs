import { MAX_REPORT, REPORT_REASONS } from "../../shared/social.js";
import { hasPermissions } from "../../shared/permissions.js";
import { choiceOf, fail, textOf } from "../chat/chat-input.mjs";
import {
  commentIdOf,
  limit,
  openPost,
  openViewer,
  peopleOf,
  postIdOf,
  presentPosts,
  readersOf,
  tell,
} from "./social-context.mjs";
import { publicComment, removeComment } from "./social-comments.mjs";
import { notifyAbout } from "./social-notify.mjs";
import { removePost } from "./social-posts.mjs";

const MAX_REPORTS = 50;

/** The post that `body` names, or a comment on it. */
async function openTarget(ctx, body) {
  const { viewer, row } = await openPost(ctx, postIdOf(body.post));
  if (!body.comment) return { viewer, row, target: row, id: `post:${row._id}` };
  const comment = await ctx.connection.social.comments.get(
    commentIdOf(body.comment),
  );
  if (comment?.postId !== row._id)
    throw fail("Bình luận này không còn nữa.", 404);
  return { viewer, row, target: comment, id: `comment:${comment._id}` };
}

function assertModerator({ user }) {
  if (!hasPermissions(user, ["SOCIAL_MODERATE"]))
    throw fail("Bạn không có quyền xử lý báo cáo.", 403);
}

export const reportActions = {
  async report(ctx, body) {
    const reason = choiceOf(
      body.reason,
      Object.keys(REPORT_REASONS),
      "Hãy chọn lý do báo cáo.",
    );
    const text = textOf(body.text, {
      min: 0,
      max: MAX_REPORT,
      message: `Phần giải thích có tối đa ${MAX_REPORT} ký tự.`,
    });
    limit(ctx, "act");
    const { user, connection } = ctx;
    const { social } = connection;
    const { viewer, row, target, id } = await openTarget(ctx, body);
    if (target.authorId === user.id)
      throw fail("Bạn không cần báo cáo nội dung của mình, hãy xóa nó.");
    await social.reports.add(
      id,
      { postId: row._id, commentId: body.comment || null },
      user.id,
      { reason, text },
    );
    const moderators = viewer.users.filter(
      (other) => !other.disabled && hasPermissions(other, ["SOCIAL_MODERATE"]),
    );
    await notifyAbout(
      ctx,
      // Who reported it is for the moderators, on their own page.
      { ...target, _id: row._id, quietFor: [] },
      moderators.map((other) => other.id),
      "report",
      { data: { by: undefined }, replaces: true },
    );
    return { reported: true };
  },

  async reports(ctx) {
    assertModerator(ctx);
    const { social } = ctx.connection;
    const viewer = await openViewer(ctx);
    const open = await social.reports.find({}, { limit: MAX_REPORTS });
    const idsOf = (key) => open.map((report) => report[key]).filter(Boolean);
    const [posts, comments] = await Promise.all([
      social.posts.find({ _id: { $in: idsOf("postId") } }),
      social.comments.find({ _id: { $in: idsOf("commentId") } }),
    ]);
    const shown = await presentPosts(ctx, viewer, posts);
    const reports = open.flatMap(({ postId, commentId, by, createdAt }) => {
      const post = shown.posts.find(({ id }) => id === postId);
      const comment = comments.find(({ _id }) => _id === commentId);
      if (!post || (commentId && !comment)) return [];
      return {
        post,
        comment: comment ? publicComment(viewer, comment) : null,
        createdAt,
        by: Object.entries(by).map(([id, report]) => ({ id, ...report })),
      };
    });
    const people = await peopleOf(
      ctx,
      viewer,
      reports.flatMap(({ comment, by }) => [
        ...(comment ? [comment.by] : []),
        ...by.map(({ id }) => id),
      ]),
    );
    return { reports, people: [...shown.people, ...people] };
  },

  /** Closes a report: what it is about stays, or goes for everyone. */
  async "close-report"(ctx, body) {
    assertModerator(ctx);
    const { connection } = ctx;
    const { viewer, row, target } = await openTarget(ctx, body);
    if (body.remove !== true) {
      await connection.social.reports.close(row._id, [body.comment || null]);
      return { removed: false };
    }
    if (target === row) {
      const readers = await readersOf(ctx, viewer, row);
      await removePost(ctx, row);
      tell(ctx, readers, { what: "removed", id: row._id });
    } else await removeComment(ctx, viewer, row, target);
    await notifyAbout(
      ctx,
      { ...target, _id: row._id, quietFor: [] },
      [target.authorId],
      "removed",
      { data: { by: undefined } },
    );
    return { removed: true };
  },
};
