import { fail } from "../chat/chat-input.mjs";
import { commentActions } from "./social-comments.mjs";
import { limit } from "./social-context.mjs";
import { downloadPicture, uploadPicture } from "./social-files.mjs";
import { peopleActions } from "./social-people.mjs";
import { postActions } from "./social-posts.mjs";
import { reportActions } from "./social-reports.mjs";
import { storyActions } from "./social-stories.mjs";

const PATH = "/api/social/";
const FILES_PATH = `${PATH}files/`;
const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

const actions = {
  ...postActions,
  ...commentActions,
  ...peopleActions,
  ...storyActions,
  ...reportActions,
};
// What visitors of the blog can do without an account: read public posts.
const FOR_GUESTS = ["feed", "post", "profile"];

function actionOf({ user }, name) {
  if (!Object.hasOwn(actions, name) && name !== "upload")
    throw fail("Không tìm thấy chức năng.", 404);
  if (!user && !FOR_GUESTS.includes(name))
    throw Object.assign(fail("Hãy đăng nhập để tiếp tục.", 401), {
      code: "AUTH_REQUIRED",
    });
  return actions[name];
}

async function answer(request, ctx) {
  const { pathname } = new URL(request.url);
  if (!ctx.user) limit(ctx, "guest", "Bạn mở quá nhiều trang.");
  if (pathname.startsWith(FILES_PATH)) {
    if (request.method !== "GET") throw fail("Phương thức không hỗ trợ.", 405);
    return downloadPicture(ctx, request, pathname.slice(FILES_PATH.length));
  }
  if (request.method !== "POST") throw fail("Phương thức không hỗ trợ.", 405);
  const name = pathname.slice(PATH.length);
  const action = actionOf(ctx, name);
  if (name === "upload") return json(await uploadPicture(ctx, request));
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw fail("Dữ liệu không hợp lệ.");
  return json(await action(ctx, body));
}

/**
 * The community. `ctx` is that of the chat, whose groups, blocks and live
 * connections it shares, with a `notifier` for the bell. `user` is null for
 * visitors, who can only read what is public.
 */
export async function handleSocial(request, ctx) {
  try {
    return await answer(request, ctx);
  } catch (error) {
    return json(
      {
        error: error.status
          ? error.message
          : "Cộng đồng đang gặp trục trặc. Hãy thử lại.",
        ...(error.code === "AUTH_REQUIRED" ? { code: error.code } : {}),
      },
      error.status || 503,
    );
  }
}
