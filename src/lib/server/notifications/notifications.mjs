import { hasPermissions } from "../../shared/permissions.js";
import { createActionRouter } from "../http/action-router.mjs";
import { fail } from "../http/errors.mjs";
import { json } from "../http/respond.mjs";

const MAX_TITLE = 120;
const MAX_TEXT = 1000;
const short = (value, length = 160) => String(value ?? "").slice(0, length);

const PUSH_LABELS = {
  announcement: "Thông báo chung",
  assignment_new: "Bài tập mới",
  assignment_due: "Sắp đến hạn nộp bài",
  assignment_overdue: "Bài tập đã quá hạn",
  assignment_graded: "Bài làm đã được chấm",
  vocab_due: "Nhắc ôn tập từ vựng",
};

function pushPayloadOf(notification) {
  const kind = notification?.kind || "";
  const data = notification?.data || {};
  const title = data.title
    ? String(data.title)
    : kind === "vocab_due"
      ? `Có ${data.count || 0} từ vựng đến hạn ôn tập`
      : PUSH_LABELS[kind] || "Thông báo mới từ Russo";
  const body = data.text
    ? String(data.text)
    : [data.className, data.dueAt ? `Hạn: ${data.dueAt}` : ""]
        .filter(Boolean)
        .join(" · ");
  const url =
    kind === "vocab_due"
      ? "/vocab"
      : kind.startsWith("assignment_") && kind !== "assignment_graded"
        ? "/assignments"
        : kind === "assignment_graded" && data.attemptId
          ? `/history/${encodeURIComponent(data.attemptId)}`
          : "/notifications";
  return { title, body, url };
}

/** Saves a notification, updates open tabs, and sends Web Push when configured. */
export const createDelivery =
  (notifications, hub, push) => async (userIds, notification) => {
    const added = await notifications.add(userIds, notification);
    for (const id of added) hub.send(id, "notification", {});
    if (push?.enabled && added.length) {
      try {
        await push.sendToUsers(added, pushPayloadOf(notification));
      } catch {
        /* Never block notification persistence on push errors. */
      }
    }
    return added;
  };

/**
 * Tells people about what happened elsewhere in the app. The action itself is
 * already saved by then, so a notification that fails never fails the action.
 */
export function createNotifier({ accounts, notifications, push } = {}, hub) {
  const deliver = createDelivery(notifications, hub, push);
  async function quietly(work) {
    if (!notifications) return;
    try {
      await work();
    } catch {
      /* Driver errors can hold connection details, so they are not logged. */
    }
  }
  const everyoneBut = async (userId, permissions = []) =>
    (await accounts.listUsers())
      .filter(
        (user) =>
          user.id !== userId &&
          !user.disabled &&
          hasPermissions(user, permissions),
      )
      .map((user) => user.id);

  return {
    feedbackSubmitted: ({ title, message }, sender) =>
      quietly(async () =>
        deliver(await everyoneBut(sender?.id, ["FEEDBACK_VIEW"]), {
          kind: "feedback_new",
          key: "feedback_new",
          data: { title: short(title || message), by: sender?.username || "" },
        }),
      ),
    feedbackAnswered: (feedback, reply, actor) =>
      quietly(async () => {
        const text = typeof reply === "string" ? reply.trim() : "";
        if (!feedback.userId || feedback.userId === actor.id) return;
        // Reopened without an answer: nothing the sender has to know.
        if (!text && feedback.status !== "done") return;
        await deliver([feedback.userId], {
          kind: text ? "feedback_reply" : "feedback_done",
          key: `feedback:${feedback.id}`,
          data: {
            title: short(feedback.title || feedback.message),
            ...(text ? { text: short(text, 500) } : {}),
          },
        });
      }),
    postWritten: (post, actor) =>
      quietly(async () => {
        if (
          hasPermissions(actor, ["BLOG_MODERATE"]) ||
          (post.status !== "pending" && !post.pendingRevision)
        )
          return;
        await deliver(await everyoneBut(actor.id, ["BLOG_MODERATE"]), {
          kind: "post_submitted",
          key: `review:${post.slug}`,
          data: { ...postOf(post), by: actor.username },
        });
      }),
    postModerated: (post, action, reason, actor) =>
      quietly(async () => {
        if (!post.authorId || post.authorId === actor.id) return;
        await deliver([post.authorId], {
          kind: `post_${action}`,
          key: `post:${post.slug}`,
          data: {
            ...postOf(post),
            ...(action === "approve" ? {} : { text: short(reason, 500) }),
          },
        });
      }),
    /** Reminders of the deadline take the place of this one: see alerts.mjs. */
    assignmentGiven: ({ id, title, className, dueAt }, studentIds, actor) =>
      quietly(() =>
        deliver(studentIds, {
          kind: "assignment_new",
          key: `assignment:${id}`,
          data: { title, className, dueAt, by: actor.username },
        }),
      ),
    assignmentGraded: (
      { studentId, attemptId, title, className, score },
      actor,
    ) =>
      quietly(() =>
        deliver([studentId], {
          kind: "assignment_graded",
          key: `graded:${attemptId}`,
          data: {
            attemptId,
            title: short(title),
            className: short(className),
            score: Number.isFinite(score) ? Math.round(score) : null,
            by: actor.username,
          },
        }),
      ),
    /** Something in the community; the page has the words for each `kind`. */
    social: (userIds, kind, { data, key }) =>
      quietly(async () => {
        if (userIds.length)
          await deliver(userIds, {
            kind: `social_${kind}`,
            key: key && `social:${key}`,
            data,
          });
      }),
    /** Unlike the others this is the action itself, so it may fail. */
    async announce({ title, text }, actor) {
      const userIds = await everyoneBut(actor.id);
      await deliver(userIds, {
        kind: "announcement",
        data: { title, text, by: actor.username },
      });
      return userIds.length;
    },
  };
}

const postOf = (post) => ({
  slug: post.slug,
  title: short(post.titleVi || post.titleRu),
  titleRu: short(post.titleRu || post.titleVi),
});

function textOf(value, max, message) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || text.length > max) throw fail(message);
  return text;
}

function idOf(value) {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !/^[a-z0-9-]{1,40}$/.test(value))
    throw fail("Thông báo không hợp lệ.");
  return value;
}

const notificationActions = {
  async list({ connection, user }, body) {
    return connection.notifications.list(user.id, {
      before: idOf(body.before),
      unreadOnly: body.unreadOnly === true,
    });
  },
  async read({ connection, user, hub }, body) {
    await connection.notifications.markRead(user.id, idOf(body.id));
    // The user's other tabs show the same count.
    hub.send(user.id, "notification", {});
    return { read: true };
  },
  async announce({ user, notifier, rateLimited }, body) {
    if (!user.isAdmin)
      throw fail("Chỉ quản trị viên được gửi thông báo chung.", 403);
    const title = textOf(
      body.title,
      MAX_TITLE,
      `Tiêu đề cần 1–${MAX_TITLE} ký tự.`,
    );
    const text = textOf(
      body.text,
      MAX_TEXT,
      `Nội dung cần 1–${MAX_TEXT} ký tự.`,
    );
    if (rateLimited())
      throw fail("Bạn gửi thông báo quá nhanh. Hãy chờ một phút.", 429);
    return { recipients: await notifier.announce({ title, text }, user) };
  },
};

export const notificationsRouter = createActionRouter({
  prefix: "/api/notifications/",
  actions: notificationActions,
  fallback: "Không gửi hoặc tải được thông báo. Hãy thử lại.",
});

/** The signed-in user's own notifications; admins can also announce. */
export async function handleNotifications(body, ctx) {
  try {
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw fail("Dữ liệu không hợp lệ.");
    if (!Object.hasOwn(notificationActions, body.action))
      throw fail("Không tìm thấy chức năng.", 404);
    return json(await notificationActions[body.action](ctx, body));
  } catch (error) {
    return json(
      {
        error: error.status
          ? error.message
          : "Không gửi hoặc tải được thông báo. Hãy thử lại.",
      },
      error.status || 503,
    );
  }
}
