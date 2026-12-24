import { activityKinds, activityPageOf } from "../../shared/activity.js";

const short = (value) =>
  String(value ?? "")
    .trim()
    .slice(0, 120);

// Kinds by the last part of the address. What people write to each other, and
// to whom, is theirs: of the chat and the community only the kind is logged.
const CHAT = {
  send: "message",
  forward: "message",
  edit: "message-edit",
  unsend: "message-unsend",
  clear: "chat-clear",
  "group-create": "group-create",
  "group-add": "group-change",
  "group-remove": "group-change",
  "group-admin": "group-change",
  "group-name": "group-change",
  "group-photo": "group-change",
  "call-start": "call",
  "call-join": "call",
};
const SOCIAL = {
  publish: "post",
  edit: "post-edit",
  delete: "post-delete",
  comment: "comment",
  "delete-comment": "comment-delete",
  react: "react",
  "react-comment": "react",
  "story-react": "react",
  vote: "vote",
  "story-add": "story",
  "story-delete": "story-delete",
  befriend: "befriend",
  unfriend: "unfriend",
  report: "report",
  "close-report": "report-close",
  "save-profile": "profile",
};
const SECURITY = {
  "change-password": "password-change",
  "generate-recovery": "recovery-code",
  "unlink-google": "google-unlink",
};
const blockOf = ({ data }) => ({ kind: data.blocked ? "block" : "unblock" });

/** What an action of the admin page was done to, as far as it has a name. */
function adminData(section, action, body, data) {
  if (action === "export") return {};
  if (section === "users" || action === "assign") {
    if (section === "classes")
      return {
        target: [data.assignment.title, data.assignment.className]
          .filter(Boolean)
          .join(" → "),
      };
    const username = data.user?.username || data.username;
    return {
      ...(username ? { target: `@${username}` } : {}),
      ...(["create", "update", "assign"].includes(action)
        ? { roles: data.user.roles }
        : {}),
      ...(data.user?.disabled ? { note: "locked" } : {}),
    };
  }
  const visible =
    typeof data.isShow === "boolean"
      ? data.isShow
      : typeof body.archived === "boolean"
        ? !body.archived
        : null;
  const target =
    data.title ||
    data.name ||
    (data.role || data.module || data.operation || data.classroom)?.name ||
    (data.exam || data.assignment || data.feedback)?.title ||
    data.post?.titleVi ||
    data.question?.prompt ||
    body.title ||
    body.name ||
    body.code ||
    body.id;
  return {
    ...(target ? { target: short(target) } : {}),
    ...(visible === null ? {} : { note: visible ? "shown" : "hidden" }),
  };
}

/**
 * Rules by address, after "/api/". Each gets the request's `body` and the
 * answer's `data` and names what happened, or returns nothing. Whose activity
 * it was is the signed-in user, unless it says `userId` or `username`.
 */
const rules = {
  "auth/setup": ({ data }) => ({ kind: "setup", userId: data.user.id }),
  "auth/login": ({ data }) => ({ kind: "login", userId: data.user.id }),
  "auth/logout": () => ({ kind: "logout" }),
  "auth/security": ({ body }) => ({ kind: SECURITY[body.action] }),
  "auth/forgot-password": ({ body }) => ({
    kind: body.action === "request" ? "reset-request" : "password-reset",
    username: body.username,
  }),
  profile: () => ({ kind: "profile" }),
  "profile/avatar": () => ({ kind: "avatar" }),
  activity: ({ body }) => {
    const page = activityPageOf(body.path);
    const article = page === "/blog" && body.path.slice("/blog/".length);
    return {
      kind: "page",
      data: { page, ...(article ? { target: short(article) } : {}) },
    };
  },
  exam: ({ body, data }) => ({
    kind: body.fresh ? "exam-generate" : "exam-start",
    data: {
      target: short(data.title),
      note: data.sessionMode,
      count: data.questions.length,
    },
  }),
  check: () => ({ kind: "answer-check" }),
  async grade({ data, connection, user }) {
    const attempt =
      data.attemptId &&
      (await connection.forUser(user.id).getAttempt(data.attemptId));
    return {
      kind: "exam-submit",
      data: {
        ...(attempt ? { target: short(attempt.exam.title) } : {}),
        count: data.items.length,
        ...(Number.isFinite(data.score)
          ? { score: data.score }
          : { note: "unscored" }),
      },
    };
  },
  "speech/recording": () => ({ kind: "recording" }),
  "speech/transcribe": () => ({ kind: "recording" }),
  "exams/seed": () => ({ kind: "exam-seed" }),
  "exams/seed-skills": () => ({ kind: "exam-seed" }),
  assistant: ({ body }) => ({
    kind: body.mode === "translate" ? "translate" : "assistant",
  }),
  feedback: () => ({ kind: "feedback" }),
  notifications: ({ body }) =>
    body.action === "announce" && {
      kind: "announce",
      data: { target: short(body.title) },
    },
  "chat/block": blockOf,
  "social/block": blockOf,
};

function ruleOf(path) {
  if (Object.hasOwn(rules, path)) return rules[path];
  const [area, name] = path.split("/");
  const kinds = { chat: CHAT, social: SOCIAL }[area];
  if (kinds && Object.hasOwn(kinds, name)) return () => ({ kind: kinds[name] });
  if (area === "admin")
    return ({ body, data }) => {
      const kind = `${name}.${body.action}`;
      return (
        Object.hasOwn(activityKinds, kind) && {
          kind,
          data: adminData(name, body.action, body, data),
        }
      );
    };
  return null;
}

/** "Chrome · Windows": enough to tell one's own devices from a stranger's. */
export function deviceOf(agent = "") {
  const named = (list) => list.find(([mark]) => agent.includes(mark))?.[1];
  const browser = named([
    ["coc_coc", "Cốc Cốc"],
    ["Edg", "Edge"],
    ["OPR/", "Opera"],
    ["SamsungBrowser", "Samsung Internet"],
    ["Firefox/", "Firefox"],
    ["FxiOS", "Firefox"],
    ["Chrome/", "Chrome"],
    ["CriOS", "Chrome"],
    ["Safari/", "Safari"],
  ]);
  const system = named([
    ["iPhone", "iPhone"],
    ["iPad", "iPad"],
    ["Android", "Android"],
    ["Windows", "Windows"],
    ["Mac OS X", "macOS"],
    ["CrOS", "ChromeOS"],
    ["Linux", "Linux"],
  ]);
  return [browser, system].filter(Boolean).join(" · ");
}

/**
 * Writes down what signed-in people do, from the requests they make. It works
 * beside the answer: nobody waits for the log, and when it fails, what the
 * person did still went through.
 */
export function createActivityLog() {
  const pending = new Set();

  async function save(request, answer, rule, seen) {
    const { connection, user, body, remoteAddress, signedIn } = seen;
    let entry = signedIn;
    if (!entry) {
      const form = body?.length ? JSON.parse(Buffer.from(body)) : {};
      entry = answer.ok
        ? await rule({
            body: form,
            data: await answer.json(),
            connection,
            user,
          })
        : { kind: "login-failed", username: form.username };
    }
    if (!entry?.kind) return;
    let userId = entry.userId || user?.id;
    if (entry.username !== undefined) {
      // Not everything typed as a name is one, so unknown names are dropped.
      const name = String(entry.username).trim().toLowerCase();
      const users = await connection.accounts.listUsers();
      userId = users.find((other) => other.username === name)?.id;
    }
    if (!userId) return;
    await connection.activity.record({
      userId,
      kind: entry.kind,
      data: entry.data,
      ip: remoteAddress === "local" ? "" : remoteAddress,
      device: deviceOf(request.headers.get("user-agent") || ""),
    });
  }

  return {
    /** `seen` is what the backend found out while it answered `request`. */
    add(request, response, seen) {
      if (!seen.connection?.activity) return;
      const path = new URL(request.url).pathname.slice("/api/".length);
      const rule = request.method === "POST" ? ruleOf(path) : null;
      const failedLogin =
        path === "auth/login" && [401, 423].includes(response.status);
      if (!seen.signedIn && !(rule && (response.ok || failedLogin))) return;
      // Copied now: the caller is about to read the answer.
      const work = save(request, response.clone(), rule, seen)
        .catch(() => {
          /* Driver errors can hold connection details, so they are not logged. */
        })
        .finally(() => pending.delete(work));
      pending.add(work);
    },
    /** Resolves once everything added so far is saved. */
    settled: () => Promise.all(pending),
  };
}
