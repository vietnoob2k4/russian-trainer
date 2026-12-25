import { hasPermissions } from "../../shared/permissions.js";
import { createDelivery } from "./notifications.mjs";

const DAY_MS = 24 * 60 * 60 * 1000;
// Deadlines are calendar days in Vietnam, which has no summer time.
const VIETNAM_MS = 7 * 60 * 60 * 1000;
/** Learners hear of a deadline when this many days are left. */
const REMIND_DAYS = [1, 3];
/** Older deadlines stay quiet, so that a long outage ends without a flood. */
const OVERDUE_DAYS = 7;
/** Articles and feedback may wait this long before staff are reminded. */
const WAITING_DAYS = 3;

const dayOf = (time) => Math.floor((time + VIETNAM_MS) / DAY_MS);
const dateOf = (day) => new Date(day * DAY_MS).toISOString().slice(0, 10);

/**
 * The reminder that a deadline (`YYYY-MM-DD`, that day included) has come to:
 * 3 or 1 days left, "overdue", or null. Only the nearest one counts, so a
 * server that was off for a while does not send them all at once.
 */
export function stageOf(dueAt, today) {
  const left = Date.parse(dueAt) / DAY_MS - today;
  if (left >= 0) return REMIND_DAYS.find((days) => left <= days) ?? null;
  return left >= -OVERDUE_DAYS ? "overdue" : null;
}

/**
 * Alerts come from the state of the data and not from something that a person
 * did, so they are looked for again and again. `once` keeps each of them from
 * being sent twice.
 */
export function createAlerts(connection, hub, now = Date.now) {
  const { accounts, admin, blog, feedback, notifications, push, vocab } =
    connection;
  const deliver = createDelivery(notifications, hub, push);

  async function assignments() {
    const today = dayOf(now());
    const open = await admin.assignmentsDue(
      dateOf(today - OVERDUE_DAYS),
      dateOf(today + Math.max(...REMIND_DAYS)),
    );
    for (const { assignment, studentIds, doneIds } of open) {
      const { id, title, className, dueAt, teacherId, createdAt } = assignment;
      const key = `assignment:${id}`;
      // Whoever has finished needs no reminder any more.
      await notifications.withdraw(key, doneIds);
      const stage = stageOf(dueAt, today);
      if (!stage) continue;
      const overdue = stage === "overdue";
      // Given today: the notification about that already names the deadline.
      if (!overdue && dayOf(new Date(createdAt).getTime()) === today) continue;
      const data = { title, className, dueAt };
      await deliver(
        studentIds.filter((student) => !doneIds.includes(student)),
        {
          kind: overdue ? "assignment_overdue" : "assignment_due",
          key,
          // With the date: a deadline that moves is announced anew.
          once: `${key}:${dueAt}:${stage}`,
          data,
        },
      );
      if (overdue && studentIds.length)
        await deliver([teacherId], {
          kind: "assignment_closed",
          once: `closed:${id}:${dueAt}`,
          data: { ...data, done: doneIds.length, total: studentIds.length },
        });
    }
  }

  /** Reminds staff once a day while something has been waiting for too long. */
  async function waiting(kind, permission, count) {
    const total = await count(new Date(now() - WAITING_DAYS * DAY_MS));
    const staff = (await accounts.listUsers())
      .filter((user) => !user.disabled && hasPermissions(user, [permission]))
      .map((user) => user.id);
    if (!total) return notifications.withdraw(kind, staff);
    await deliver(staff, {
      kind,
      key: kind,
      once: `${kind}:${dayOf(now())}`,
      data: { total },
    });
  }

  async function vocabDue() {
    if (!vocab?.dueCountsByUser) return;
    const today = dayOf(now());
    const dueMap = await vocab.dueCountsByUser(now());
    for (const [userId, count] of dueMap.entries()) {
      if (!count) continue;
      await deliver([userId], {
        kind: "vocab_due",
        key: `vocab_due:${userId}`,
        once: `vocab_due:${userId}:${today}`,
        data: { count },
      });
    }
  }

  return {
    /** Each check stands alone: one that fails does not hold up the others. */
    async run() {
      const checks = [
        assignments,
        vocabDue,
        () =>
          waiting("posts_waiting", "BLOG_MODERATE", (before) =>
            blog.countDocuments({
              $or: [
                { status: "pending", submittedAt: { $lt: before } },
                { "pendingRevision.submittedAt": { $lt: before } },
              ],
            }),
          ),
        () =>
          waiting("feedback_waiting", "FEEDBACK_MANAGE", (before) =>
            feedback.countDocuments({
              status: "new",
              createdAt: { $lt: before },
            }),
          ),
      ];
      for (const check of checks) {
        try {
          await check();
        } catch {
          /* Tried again next time. Driver errors can hold connection details,
             so they are not logged. */
        }
      }
    },
  };
}
