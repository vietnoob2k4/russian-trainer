import { createActivityStore } from "../activity/activity-store.mjs";
import { createAdminStore } from "../admin/admin.mjs";
import { createAccountStore } from "../auth/accounts.mjs";
import { createProfileStore } from "../auth/profile-store.mjs";
import { createBlogStore } from "../blog/blog-store.mjs";
import { createFeedbackStore } from "../blog/feedback-store.mjs";
import { DEFAULT_STORAGE_MB, createChatFiles } from "../chat/chat-files.mjs";
import { createChatStore } from "../chat/chat-store.mjs";
import { createNotificationStore } from "../notifications/notification-store.mjs";
import { createPushStore } from "../notifications/push-store.mjs";
import {
  DEFAULT_STORAGE_MB as SOCIAL_STORAGE_MB,
  createSocialFiles,
} from "../social/social-files.mjs";
import { createSocialStore } from "../social/social-store.mjs";
import { createVocabStore } from "../vocab/vocab-store.mjs";
import { createExamStore } from "./exam-store.mjs";

/**
 * Shared store factory used by both `connectDatabase` and test fixtures so
 * every store shares the same clock, dependencies and single blog/feedback instance.
 */
export function createStores(
  db,
  {
    namespace = "default",
    now = Date.now,
    env = process.env,
    migrateOnInit = false,
    chatMaxBytes,
    chatMaxPerOwner,
    socialMaxBytes,
    accountOptions,
  } = {},
) {
  const store = createExamStore(db, namespace, { migrateOnInit });
  const accounts = createAccountStore(db, accountOptions);
  const blog = createBlogStore(db);
  const feedback = createFeedbackStore(db, now);
  const profile = createProfileStore(db, now);
  const chat = createChatStore(db, now, {
    encryptionKey: env.CHAT_ENCRYPTION_KEY,
  });
  const resolvedChatMax =
    chatMaxBytes ??
    (Number(env.CHAT_STORAGE_MB) || DEFAULT_STORAGE_MB) * 1024 * 1024;
  const chatFiles = createChatFiles(db, {
    now,
    maxBytes: resolvedChatMax,
    maxPerOwner:
      chatMaxPerOwner ??
      Math.max(
        Math.min(resolvedChatMax, 25 * 1024 * 1024),
        Math.floor(resolvedChatMax / 10),
      ),
  });
  const social = createSocialStore(db, {
    now,
    files: createSocialFiles(db, {
      now,
      maxBytes:
        socialMaxBytes ??
        (Number(env.SOCIAL_STORAGE_MB) || SOCIAL_STORAGE_MB) * 1024 * 1024,
    }),
  });
  const notifications = createNotificationStore(db, now);
  const push = createPushStore(db, { now, env });
  const admin = createAdminStore(db, now, {
    blogStore: blog,
    feedbackStore: feedback,
  });
  const activity = createActivityStore(db, now);
  const vocab = createVocabStore(db, now);

  return {
    store,
    accounts,
    blog,
    feedback,
    profile,
    chat,
    chatFiles,
    social,
    notifications,
    push,
    admin,
    activity,
    vocab,
    forUser: (id) => createExamStore(db, `app-user:${id}`),
    async initialize() {
      await Promise.all([
        store.initialize(),
        accounts.initialize().then(async () => {
          if (
            env.NODE_ENV === "development" &&
            env.DEV_ADMIN_USERNAME &&
            env.DEV_ADMIN_PASSWORD
          ) {
            await accounts.ensureDevAdmin(
              env.DEV_ADMIN_USERNAME,
              env.DEV_ADMIN_PASSWORD,
            );
          }
        }),
        blog.initialize(),
        feedback.initialize(),
        profile.initialize(),
        chat.initialize(),
        chatFiles.initialize(),
        social.initialize(),
        notifications.initialize(),
        push.initialize(),
        admin.initialize(),
        activity.initialize(),
        vocab.initialize(),
      ]);
    },
  };
}
