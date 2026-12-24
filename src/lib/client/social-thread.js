/**
 * The comments of one post that are on screen: by their id, with the ids that
 * start the earlier ones of the post ("") and of each comment's answers.
 * `gone` keeps what was deleted, because news of it can arrive twice.
 */
export const emptyThread = { comments: {}, older: {}, gone: {} };

const keyOf = (parent) => parent || "";

/** Ids sort by time. */
export const commentsIn = ({ comments }, parent = null) =>
  Object.values(comments)
    .filter((comment) => comment.parent === parent)
    .sort((a, b) => (a.id < b.id ? -1 : 1));

/** Whether the comments under `parent` have been loaded. */
export const isLoaded = (thread, parent = null) =>
  keyOf(parent) in thread.older;

export function withPage(thread, parent, { comments, older }) {
  const added = comments.filter(({ id }) => !thread.gone[id]);
  return {
    ...thread,
    comments: {
      ...thread.comments,
      ...Object.fromEntries(added.map((comment) => [comment.id, comment])),
    },
    older: { ...thread.older, [keyOf(parent)]: older },
  };
}

const withReplies = (comments, id, step) =>
  comments[id]
    ? {
        ...comments,
        [id]: {
          ...comments[id],
          replies: Math.max(0, comments[id].replies + step),
        },
      }
    : comments;

/** A comment that has changed or, with `isNew`, was just written. */
export function withComment(thread, comment, isNew = false) {
  const { id, parent } = comment;
  const isKnown = id in thread.comments;
  // A change to one that is not on screen would leave a gap around it.
  if (thread.gone[id] || (!isKnown && !isNew)) return thread;
  const comments = { ...thread.comments, [id]: comment };
  return {
    ...thread,
    comments: isKnown ? comments : withReplies(comments, parent, 1),
  };
}

export function withoutComment(thread, { id, parent }) {
  if (thread.gone[id]) return thread;
  const left = Object.entries(thread.comments).filter(
    ([key, comment]) => key !== id && comment.parent !== id,
  );
  return {
    ...thread,
    comments: withReplies(Object.fromEntries(left), parent, -1),
    gone: { ...thread.gone, [id]: true },
  };
}
