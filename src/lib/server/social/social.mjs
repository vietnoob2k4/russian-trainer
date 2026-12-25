import { createActionRouter } from "../http/action-router.mjs";
import { fail } from "../http/errors.mjs";
import { commentActions } from "./social-comments.mjs";
import { limit } from "./social-context.mjs";
import { downloadPicture, uploadPicture } from "./social-files.mjs";
import { peopleActions } from "./social-people.mjs";
import { postActions } from "./social-posts.mjs";
import { reportActions } from "./social-reports.mjs";
import { storyActions } from "./social-stories.mjs";

const actions = {
  ...postActions,
  ...commentActions,
  ...peopleActions,
  ...storyActions,
  ...reportActions,
};

/**
 * The community. `ctx` is that of the chat, whose groups, blocks and live
 * connections it shares, with a `notifier` for the bell. `user` is null for
 * visitors, who can only read what is public.
 */
export const handleSocial = createActionRouter({
  prefix: "/api/social/",
  actions,
  guestActions: ["feed", "post", "profile"],
  fallback: "Cộng đồng đang gặp trục trặc. Hãy thử lại.",
  onRequest(_request, ctx) {
    if (!ctx.user) limit(ctx, "guest", "Bạn mở quá nhiều trang.");
  },
  special: {
    "files/": async (request, ctx, id) => {
      if (request.method !== "GET") {
        throw fail("Phương thức không hỗ trợ.", 405);
      }
      return downloadPicture(ctx, request, id);
    },
    upload: async (request, ctx) => {
      if (request.method !== "POST") {
        throw fail("Phương thức không hỗ trợ.", 405);
      }
      if (!ctx.user) {
        throw fail("Hãy đăng nhập để tiếp tục.", 401, {
          code: "AUTH_REQUIRED",
        });
      }
      return Response.json(await uploadPicture(ctx, request), {
        headers: { "Cache-Control": "no-store" },
      });
    },
  },
});
