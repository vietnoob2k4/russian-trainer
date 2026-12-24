import { titleOf } from "../../shared/social.js";

/**
 * Tells people about something that the user did with a post. Nobody hears of
 * what they did themselves, nor about posts they turned off, and with
 * `readers` only those who can see the post do. `replaces` lets a newer
 * notification of this kind take the place of an unread one.
 */
export async function notifyAbout(
  { user, notifier },
  row,
  userIds,
  kind,
  { readers, data, replaces = false } = {},
) {
  const told = [...new Set(userIds)].filter(
    (id) =>
      id !== user.id &&
      (!readers || readers.has(id)) &&
      !row.quietFor?.includes(id),
  );
  await notifier.social(told, kind, {
    key: replaces ? `${kind}:${row._id}` : null,
    data: {
      by: user.username,
      post: row._id,
      title: titleOf(row, "vi-ru"),
      titleRu: titleOf(row, "ru"),
      ...data,
    },
  });
}

/** Tells one person about the user themselves. */
export const notifyPerson = ({ user, notifier }, userId, kind, data) =>
  notifier.social([userId], kind, {
    key: `${kind}:${user.id}`,
    data: { title: user.username, user: user.id, ...data },
  });
