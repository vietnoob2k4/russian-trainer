import {
  AVATAR_FRAME_IDS,
  resolveAvatarFrame,
} from "../../shared/avatar-frames.js";

import { LEVELS as PROFILE_LEVELS } from "../../shared/exercise-types.js";
import { fail } from "../http/errors.mjs";
export { PROFILE_LEVELS };
export const AVATAR_COLORS = ["crimson", "forest", "gold", "slate", "plum"];
export { AVATAR_FRAME_IDS };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CLOUDINARY_URL_RE = /^https:\/\/res\.cloudinary\.com\/[^\s]+$/;

export function defaultProfile() {
  return {
    fullName: "",
    email: "",
    phone: "",
    targetLevel: "A2",
    studyGoal: "",
    bio: "",
    avatarColor: "crimson",
    avatarFrame: "none",
    avatarUrl: "",
    avatarPublicId: "",
  };
}

function sanitizeProfile(doc) {
  const base = defaultProfile();
  if (!doc) return base;
  return {
    fullName: typeof doc.fullName === "string" ? doc.fullName : base.fullName,
    email: typeof doc.email === "string" ? doc.email : base.email,
    phone: typeof doc.phone === "string" ? doc.phone : base.phone,
    targetLevel: PROFILE_LEVELS.includes(doc.targetLevel)
      ? doc.targetLevel
      : base.targetLevel,
    studyGoal:
      typeof doc.studyGoal === "string" ? doc.studyGoal : base.studyGoal,
    bio: typeof doc.bio === "string" ? doc.bio : base.bio,
    avatarColor: AVATAR_COLORS.includes(doc.avatarColor)
      ? doc.avatarColor
      : base.avatarColor,
    avatarFrame: resolveAvatarFrame(doc.avatarFrame),
    avatarUrl:
      typeof doc.avatarUrl === "string" && CLOUDINARY_URL_RE.test(doc.avatarUrl)
        ? doc.avatarUrl
        : base.avatarUrl,
    avatarPublicId:
      typeof doc.avatarPublicId === "string"
        ? doc.avatarPublicId
        : base.avatarPublicId,
    ...(doc.updatedAt ? { updatedAt: doc.updatedAt } : {}),
  };
}

export function createProfileStore(db, now = Date.now) {
  const profiles = db.collection("user_profiles");

  return {
    async initialize() {
      await profiles.createIndex({ userId: 1 }, { unique: true });
    },

    async getProfile(userId) {
      if (!userId) return defaultProfile();
      const doc = await profiles.findOne(
        { userId },
        { projection: { _id: 0 } },
      );
      return sanitizeProfile(doc);
    },

    /** Where the pictures of these people are, by their id. */
    async avatarsOf(userIds) {
      const rows = await profiles
        .find(
          { userId: { $in: userIds } },
          { projection: { userId: 1, avatarUrl: 1 } },
        )
        .toArray();
      return new Map(
        rows.map((row) => [row.userId, sanitizeProfile(row).avatarUrl]),
      );
    },

    /** Pictures and avatar frames of these people, by their id. */
    async avatarDetailsOf(userIds) {
      const rows = await profiles
        .find(
          { userId: { $in: userIds } },
          { projection: { userId: 1, avatarUrl: 1, avatarFrame: 1 } },
        )
        .toArray();
      return new Map(
        rows.map((row) => {
          const clean = sanitizeProfile(row);
          return [
            row.userId,
            { avatarUrl: clean.avatarUrl, avatarFrame: clean.avatarFrame },
          ];
        }),
      );
    },

    async saveProfile(userId, body, { trusted = false } = {}) {
      if (!userId) throw fail("Chưa xác định tài khoản.", 401);
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw fail("Dữ liệu hồ sơ không hợp lệ.", 400);
      }
      if (!trusted) {
        const { avatarUrl: _u, avatarPublicId: _p, ...rest } = body;
        body = rest;
      }

      const existing = await this.getProfile(userId);
      const next = { ...existing };

      if (body.fullName !== undefined) {
        if (typeof body.fullName !== "string")
          throw fail("Họ tên không hợp lệ.", 400);
        const v = body.fullName.trim();
        if (v.length > 80) throw fail("Họ tên tối đa 80 ký tự.", 400);
        next.fullName = v;
      }

      if (body.email !== undefined) {
        if (typeof body.email !== "string")
          throw fail("Email không hợp lệ.", 400);
        const v = body.email.trim();
        if (v.length > 120 || (v && !EMAIL_RE.test(v))) {
          throw fail("Địa chỉ email không hợp lệ.", 400);
        }
        next.email = v;
      }

      if (body.phone !== undefined) {
        if (typeof body.phone !== "string")
          throw fail("Số điện thoại không hợp lệ.", 400);
        const v = body.phone.trim();
        if (v.length > 30) throw fail("Số điện thoại tối đa 30 ký tự.", 400);
        next.phone = v;
      }

      if (body.targetLevel !== undefined) {
        if (!PROFILE_LEVELS.includes(body.targetLevel)) {
          throw fail("Trình độ mục tiêu không hợp lệ.", 400);
        }
        next.targetLevel = body.targetLevel;
      }

      if (body.studyGoal !== undefined) {
        if (typeof body.studyGoal !== "string")
          throw fail("Mục tiêu học tập không hợp lệ.", 400);
        const v = body.studyGoal.trim();
        if (v.length > 120)
          throw fail("Mục tiêu học tập tối đa 120 ký tự.", 400);
        next.studyGoal = v;
      }

      if (body.bio !== undefined) {
        if (typeof body.bio !== "string")
          throw fail("Giới thiệu không hợp lệ.", 400);
        const v = body.bio.trim();
        if (v.length > 400) throw fail("Giới thiệu tối đa 400 ký tự.", 400);
        next.bio = v;
      }

      if (body.avatarColor !== undefined) {
        if (!AVATAR_COLORS.includes(body.avatarColor)) {
          throw fail("Màu đại diện không hợp lệ.", 400);
        }
        next.avatarColor = body.avatarColor;
      }

      if (body.avatarFrame !== undefined) {
        if (!AVATAR_FRAME_IDS.includes(body.avatarFrame)) {
          throw fail("Khung ảnh đại diện không hợp lệ.", 400);
        }
        next.avatarFrame = body.avatarFrame;
      }

      if (body.avatarUrl !== undefined) {
        if (typeof body.avatarUrl !== "string")
          throw fail("Đường dẫn ảnh đại diện không hợp lệ.", 400);
        const v = body.avatarUrl.trim();
        if (v && (v.length > 500 || !CLOUDINARY_URL_RE.test(v))) {
          throw fail("Ảnh đại diện phải lưu trên Cloudinary.", 400);
        }
        next.avatarUrl = v;
      }

      if (body.avatarPublicId !== undefined) {
        if (typeof body.avatarPublicId !== "string")
          throw fail("Mã ảnh đại diện không hợp lệ.", 400);
        next.avatarPublicId = body.avatarPublicId.trim().slice(0, 180);
      }

      const updatedAt = new Date(now());
      await profiles.updateOne(
        { userId },
        {
          $set: {
            userId,
            fullName: next.fullName,
            email: next.email,
            phone: next.phone,
            targetLevel: next.targetLevel,
            studyGoal: next.studyGoal,
            bio: next.bio,
            avatarColor: next.avatarColor,
            avatarFrame: next.avatarFrame,
            avatarUrl: next.avatarUrl,
            avatarPublicId: next.avatarPublicId,
            updatedAt,
          },
        },
        { upsert: true },
      );

      return { ...next, updatedAt };
    },
  };
}
