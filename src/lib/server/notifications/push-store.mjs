import { createHash } from "node:crypto";
import { sendNotification, setVapidDetails } from "web-push";
import { fail } from "../http/errors.mjs";

const MAX_PER_USER = 8;

const endpointHash = (endpoint) =>
  createHash("sha256").update(String(endpoint)).digest("hex").slice(0, 32);

function isValidSubscription(sub) {
  if (!sub || typeof sub !== "object") return false;
  if (
    typeof sub.endpoint !== "string" ||
    sub.endpoint.length > 2048 ||
    !/^https:\/\//i.test(sub.endpoint)
  ) {
    // Allow http://localhost only for local testing.
    if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(sub.endpoint))
      return false;
  }
  const p256dh = sub.keys?.p256dh;
  const auth = sub.keys?.auth;
  return (
    typeof p256dh === "string" &&
    p256dh.length >= 16 &&
    p256dh.length <= 256 &&
    typeof auth === "string" &&
    auth.length >= 8 &&
    auth.length <= 128
  );
}

/**
 * Web Push (VAPID) subscription store and delivery helper.
 * Gracefully no-ops when VAPID keys are absent from env.
 */
export function createPushStore(
  db,
  { now = Date.now, env = process.env, sender } = {},
) {
  const col = db.collection("push_subscriptions");
  const publicKey = (
    env.VAPID_PUBLIC_KEY ||
    env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
    ""
  ).trim();
  const privateKey = (env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (
    env.VAPID_SUBJECT || "mailto:admin@russian-trainer.local"
  ).trim();
  const enabled = !!(publicKey && privateKey);

  let configured = false;
  function ensureConfigured() {
    if (!enabled || configured || sender) return;
    setVapidDetails(subject, publicKey, privateKey);
    configured = true;
  }

  const sendFn =
    sender ||
    ((subscription, payload) => {
      ensureConfigured();
      return sendNotification(subscription, payload, { TTL: 86400 });
    });

  return {
    enabled: enabled || !!sender,
    publicKey: publicKey || "",

    async initialize() {
      await Promise.all([
        col.createIndex({ userId: 1, updatedAt: -1 }),
        col.createIndex({ endpointHash: 1 }, { unique: true }),
      ]);
    },

    async upsert(userId, subscription, { userAgent = "" } = {}) {
      if (!userId) throw fail("Hãy đăng nhập để bật thông báo đẩy.", 401);
      if (!isValidSubscription(subscription)) {
        throw fail("Thông tin đăng ký Web Push không hợp lệ.");
      }
      const hash = endpointHash(subscription.endpoint);
      const clean = {
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
      };
      const updatedAt = new Date(now());
      await col.updateOne(
        { endpointHash: hash },
        {
          $set: {
            userId,
            endpointHash: hash,
            subscription: clean,
            userAgent: String(userAgent || "").slice(0, 200),
            updatedAt,
          },
          $setOnInsert: { _id: hash, createdAt: updatedAt },
        },
        { upsert: true },
      );
      // Keep only the newest MAX_PER_USER devices per user.
      const own = await col.find({ userId }).sort({ updatedAt: -1 }).toArray();
      if (own.length > MAX_PER_USER) {
        const drop = own.slice(MAX_PER_USER).map((d) => d.endpointHash);
        await col.deleteMany({ endpointHash: { $in: drop } });
      }
      return { saved: true, enabled: enabled || !!sender };
    },

    async remove(userId, endpoint) {
      if (!userId) throw fail("Hãy đăng nhập.", 401);
      if (typeof endpoint === "string" && endpoint.trim()) {
        await col.deleteOne({
          userId,
          endpointHash: endpointHash(endpoint.trim()),
        });
      } else {
        await col.deleteMany({ userId });
      }
      return { removed: true };
    },

    async hasSubscription(userId) {
      if (!userId) return false;
      return (await col.countDocuments({ userId })) > 0;
    },

    async sendToUsers(userIds, payload) {
      if ((!enabled && !sender) || !userIds?.length) return 0;
      const docs = await col.find({ userId: { $in: userIds } }).toArray();
      if (!docs.length) return 0;
      const body = JSON.stringify({
        title: String(payload?.title || "Russo").slice(0, 120),
        body: String(payload?.body || "").slice(0, 280),
        icon: payload?.icon || "/icons/icon-192.png",
        url: payload?.url || "/notifications",
      });
      let sent = 0;
      const expired = [];
      await Promise.all(
        docs.map(async (doc) => {
          try {
            await sendFn(doc.subscription, body);
            sent += 1;
          } catch (error) {
            const code = error?.statusCode || error?.status;
            if (code === 404 || code === 410) {
              expired.push(doc.endpointHash);
            }
          }
        }),
      );
      if (expired.length) {
        await col.deleteMany({ endpointHash: { $in: expired } });
      }
      return sent;
    },
  };
}
