import {
  EDIT_MS,
  MAX_FILES,
  MAX_PINS,
  MAX_POLL_OPTIONS,
  MAX_TEXT,
  STICKERS,
  kindOf,
  quoteOf,
} from "../../shared/chat.js";
import { assertCanSend, openChat, post, tell } from "./chat-context.mjs";
import { signFileQuery } from "./chat-files.mjs";
import {
  chatIdOf,
  choiceOf,
  emojiOf,
  fail,
  listOf,
  messageIdOf,
  textOf,
} from "./chat-input.mjs";
import { assertVote, pollOf, pollOptionOf } from "../http/poll.mjs";
import { fetchLinkPreview } from "./link-preview.mjs";
import { publicMessage } from "./chat-store.mjs";

const MAX_FORWARDS = 20;
const TEXT_NEEDED = `Tin nhắn cần 1–${MAX_TEXT} ký tự.`;
// Parts of a message that forwarding copies.
const FORWARDED = ["text", "files", "sticker", "place", "question", "shared"];

const pageIdOf = (value) =>
  value === undefined ? undefined : messageIdOf(value, "Trang không hợp lệ.");

/** Copies a question out of the sender's own submitted attempt. */
async function questionOf(store, reference) {
  const { attemptId, index } = reference;
  if (
    typeof attemptId !== "string" ||
    !/^[a-zA-Z0-9_-]{1,90}$/.test(attemptId) ||
    !Number.isInteger(index)
  )
    throw fail("Câu hỏi đính kèm không hợp lệ.");
  const record = await store.getAttempt(attemptId);
  const question = record?.exam.questions?.[index];
  if (!question) throw fail("Không tìm thấy câu hỏi đính kèm.", 404);
  const text = (value) => String(value ?? "").slice(0, 1500);
  return {
    exam: text(record.exam.title),
    number: index + 1,
    type: question.type,
    context: text(question.context),
    prompt: text(question.prompt),
    answer: text(record.answers?.[index]),
    correction: text(
      record.result?.items?.find((item) => item.id === index)?.correction,
    ),
  };
}

function placeOf(place) {
  const { lat, lng } = place || {};
  const isWithin = (value, limit) =>
    typeof value === "number" && Math.abs(value) <= limit;
  if (!isWithin(lat, 90) || !isWithin(lng, 180))
    throw fail("Vị trí không hợp lệ.");
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

function e2eeOf(raw) {
  if (
    !raw ||
    typeof raw !== "object" ||
    raw.v !== 1 ||
    typeof raw.iv !== "string" ||
    raw.iv.length < 12 ||
    raw.iv.length > 64 ||
    typeof raw.ct !== "string" ||
    raw.ct.length < 1 ||
    raw.ct.length > 16000 ||
    typeof raw.fromKeyId !== "string" ||
    !/^[0-9a-f]{16}$/.test(raw.fromKeyId) ||
    typeof raw.toKeyId !== "string" ||
    !/^[0-9a-f]{16}$/.test(raw.toKeyId)
  ) {
    throw fail("Dữ liệu mã hóa đầu cuối không hợp lệ.");
  }
  return {
    v: 1,
    iv: raw.iv,
    ct: raw.ct,
    fromKeyId: raw.fromKeyId,
    toKeyId: raw.toKeyId,
  };
}

/** What a new message says, as far as the request alone can tell. */
function contentOf(body, userId) {
  if (body.e2ee !== undefined) {
    return { text: "", e2ee: e2eeOf(body.e2ee) };
  }
  if (body.sticker !== undefined)
    return {
      sticker: choiceOf(body.sticker, STICKERS, "Nhãn dán không hợp lệ."),
    };
  if (body.poll !== undefined) return { poll: pollOf(body.poll, userId) };
  if (body.place !== undefined) return { place: placeOf(body.place) };
  const files = listOf(body.files ?? [], (id) => id, {
    min: 0,
    max: MAX_FILES,
    message: `Mỗi tin nhắn đính kèm tối đa ${MAX_FILES} tệp.`,
  });
  if (!files.every((id) => typeof id === "string" && /^[0-9a-f]{32}$/.test(id)))
    throw fail("Tệp đính kèm không hợp lệ.");
  return {
    text: textOf(body.text, {
      min: files.length || body.shared ? 0 : 1,
      max: MAX_TEXT,
      message: TEXT_NEEDED,
    }),
    ...(files.length ? { files } : {}),
  };
}

/** Members whose `@name` is in the text, and "all" for `@all`. */
function mentionsOf(text, chat) {
  if (!chat.isGroup || !text?.includes("@")) return undefined;
  const isNamed = (name) =>
    new RegExp(
      `(?<![\\w.-])@${name.replace(/[.\\-]/g, "\\$&")}(?![\\w-]|\\.\\w)`,
      "i",
    ).test(text);
  const found = chat.members
    .filter((member) => isNamed(member.username))
    .map((member) => member.id);
  if (isNamed("all")) found.push("all");
  return found.length ? found : undefined;
}

/** Stores a message together with the files that belong to it. */
async function postWithFiles(ctx, chat, content, claimed = null) {
  const { chatFiles } = ctx.connection;
  const { conversation } = chat;
  if (!content.files) return post(ctx, chat, content);
  const messageId = ctx.connection.chat.newId();
  const metadata =
    claimed || (await chatFiles.pending(content.files, ctx.user.id));
  const ids = metadata.map((file) => file.id);
  await chatFiles.attach(
    ids,
    { conversationId: conversation._id, messageId },
    conversation.ttl ? new Date(ctx.now() + conversation.ttl * 1000) : null,
  );
  try {
    return await post(
      ctx,
      chat,
      { ...content, files: metadata },
      { id: messageId },
    );
  } catch (error) {
    await chatFiles.release(ids, messageId).catch(() => {});
    throw error;
  }
}

/** A message of the conversation in `body`, as `user` may see it. */
async function openMessage(ctx, body) {
  const chat = await openChat(ctx, chatIdOf(body.with));
  const row = await ctx.connection.chat.message(
    chat.conversation,
    messageIdOf(body.id),
    ctx.user.id,
  );
  if (!row) throw fail("Không tìm thấy tin nhắn.", 404);
  return { chat, row };
}

/** Like `openMessage`, for doing something with it in the conversation. */
async function openForAction(ctx, body, isPossible) {
  if (ctx.limited("act"))
    throw fail("Bạn thao tác quá nhanh. Hãy chờ một phút.", 429);
  const { chat, row } = await openMessage(ctx, body);
  assertCanSend(chat);
  if (!isPossible(kindOf(row), row))
    throw fail("Không thực hiện được với tin nhắn này.", 409);
  return { chat, row };
}

function showChange({ hub }, chat, message) {
  tell(hub, chat, "update", { message });
  return { message };
}

const isContent = (kind) => !["unsent", "event", "call"].includes(kind);

export const messageActions = {
  async messages(ctx, body) {
    const range = {
      before: pageIdOf(body.before),
      after: pageIdOf(body.after),
      around: pageIdOf(body.around),
    };
    const chat = await openChat(ctx, chatIdOf(body.with));
    const page = await ctx.connection.chat.page(
      chat.conversation,
      ctx.user.id,
      range,
    );
    if (ctx.fileSecret && page.messages?.length) {
      const nowMs = ctx.now();
      const fileQueries = {};
      for (const msg of page.messages) {
        for (const f of msg.files || []) {
          if (f?.id)
            fileQueries[f.id] = signFileQuery(
              "chat",
              f.id,
              ctx.user.id,
              ctx.fileSecret,
              nowMs,
            );
        }
        if (msg.replyTo?.picture) {
          fileQueries[msg.replyTo.picture] = signFileQuery(
            "chat",
            msg.replyTo.picture,
            ctx.user.id,
            ctx.fileSecret,
            nowMs,
          );
        }
      }
      if (Object.keys(fileQueries).length) page.fileQueries = fileQueries;
    }
    return page;
  },

  async send(ctx, body) {
    const id = chatIdOf(body.with);
    const content = contentOf(body, ctx.user.id);
    const quoted =
      body.replyTo === undefined ? null : messageIdOf(body.replyTo);
    const chat = await openChat(ctx, id);
    assertCanSend(chat);
    if (ctx.limited("send"))
      throw fail("Bạn nhắn quá nhanh. Hãy chờ một phút.", 429);
    const { connection, user } = ctx;
    if (content.e2ee && chat.isGroup) {
      throw fail("Mã hóa đầu cuối (Secret Chat) chỉ hỗ trợ chat 1–1.");
    }
    if (body.question && !content.e2ee)
      content.question = await questionOf(
        connection.forUser(user.id),
        body.question,
      );
    if (body.shared && !content.e2ee) {
      if (!ctx.resolveShared)
        throw fail("Tính năng chia sẻ hiện chưa sẵn sàng.", 503);
      content.shared = await ctx.resolveShared(ctx, body.shared);
    }
    if (quoted) {
      const row = await connection.chat.message(
        chat.conversation,
        quoted,
        user.id,
      );
      if (!row || !isContent(kindOf(row)))
        throw fail("Không tìm thấy tin nhắn để trả lời.", 404);
      content.replyTo = quoteOf(publicMessage(row));
      if (content.e2ee) content.replyTo.text = "";
    }
    if (!content.e2ee) {
      const mentions = mentionsOf(content.text, chat);
      if (mentions) content.mentions = mentions;
    }
    return { message: await postWithFiles(ctx, chat, content) };
  },

  async read(ctx, body) {
    const { connection, user, hub } = ctx;
    const chat = await openChat(ctx, chatIdOf(body.with));
    hub.send(user.id, "read", { with: chat.id });
    if (!chat.isStored) return { read: true };
    const before = chat.conversation.seen?.[user.id];
    const seen = await connection.chat.markRead(chat.conversation, user.id);
    if (seen && seen !== before)
      tell(hub, chat, "seen", { by: user.id, id: seen }, user.id);
    return { read: true };
  },

  async typing(ctx, body) {
    const id = chatIdOf(body.with);
    if (ctx.limited("typing")) return { typing: false };
    const chat = await openChat(ctx, id);
    if (chat.canSend)
      tell(ctx.hub, chat, "typing", { by: ctx.user.id }, ctx.user.id);
    return { typing: chat.canSend };
  },

  async edit(ctx, body) {
    const text = textOf(body.text, { max: MAX_TEXT, message: TEXT_NEEDED });
    const { chat, row } = await openForAction(
      ctx,
      body,
      (kind, { senderId, text: old }) =>
        isContent(kind) && !!old && senderId === ctx.user.id,
    );
    if (ctx.now() - row.createdAt.getTime() > EDIT_MS)
      throw fail("Chỉ sửa được tin nhắn trong 15 phút sau khi gửi.", 409);
    return showChange(
      ctx,
      chat,
      await ctx.connection.chat.edit(row, text, mentionsOf(text, chat) || []),
    );
  },

  /** Takes a message back for everyone. Works after losing the right to write. */
  async unsend(ctx, body) {
    const { chat, row } = await openMessage(ctx, body);
    if (row.senderId !== ctx.user.id || !isContent(kindOf(row)))
      throw fail("Bạn chỉ thu hồi được tin nhắn của mình.", 403);
    const message = await ctx.connection.chat.unsend(row);
    if (row.files)
      await ctx.connection.chatFiles.release(
        row.files.map((file) => file.id),
        row._id,
      );
    return showChange(ctx, chat, message);
  },

  /** Removes a message for the user alone. */
  async hide(ctx, body) {
    const { connection, user, hub } = ctx;
    const { chat, row } = await openMessage(ctx, body);
    await connection.chat.hide(row, user.id);
    hub.send(user.id, "removed", { with: chat.id, id: row._id });
    return { hidden: true };
  },

  async react(ctx, body) {
    const emoji = body.emoji === null ? null : emojiOf(body.emoji);
    const { chat, row } = await openForAction(ctx, body, isContent);
    return showChange(
      ctx,
      chat,
      await ctx.connection.chat.mark(
        row._id,
        `reactions.${ctx.user.id}`,
        emoji,
      ),
    );
  },

  async forward(ctx, body) {
    const targets = listOf(body.to, chatIdOf, {
      max: MAX_FORWARDS,
      message: `Chọn 1–${MAX_FORWARDS} người hoặc nhóm để chuyển tiếp.`,
    });
    const { row } = await openMessage(ctx, body);
    if (!isContent(kindOf(row)) || row.poll)
      throw fail("Không chuyển tiếp được tin nhắn này.", 409);
    const chats = await Promise.all(targets.map((id) => openChat(ctx, id)));
    chats.forEach(assertCanSend);
    const content = { forwarded: true };
    for (const part of FORWARDED) if (row[part]) content[part] = row[part];
    for (const chat of chats) {
      if (ctx.limited("send"))
        throw fail("Bạn nhắn quá nhanh. Hãy chờ một phút.", 429);
      await postWithFiles(ctx, chat, content, row.files);
    }
    return { sent: targets.length };
  },

  async pin(ctx, body) {
    const { chat, row } = await openForAction(ctx, body, isContent);
    const { conversation } = chat;
    const pins = conversation.pins || [];
    const isPinned = pins.includes(row._id);
    if (body.pinned !== true) {
      if (isPinned)
        await ctx.connection.chat.change(conversation, {
          $pull: { pins: row._id },
        });
    } else if (!isPinned) {
      if (pins.length >= MAX_PINS)
        throw fail(`Mỗi cuộc trò chuyện ghim tối đa ${MAX_PINS} tin.`, 409);
      await ctx.connection.chat.change(conversation, {
        $addToSet: { pins: row._id },
      });
      await post(ctx, chat, { event: { type: "pin" } });
    }
    tell(ctx.hub, chat, "people");
    return { pinned: body.pinned === true };
  },

  async pins(ctx, body) {
    const chat = await openChat(ctx, chatIdOf(body.with));
    return {
      messages: await ctx.connection.chat.pinned(
        chat.conversation,
        ctx.user.id,
      ),
    };
  },

  async vote(ctx, body) {
    const { chat, row } = await openForAction(
      ctx,
      body,
      (kind) => kind === "poll",
    );
    const wanted = assertVote(row.poll, body.options, MAX_POLL_OPTIONS);
    return showChange(
      ctx,
      chat,
      await ctx.connection.chat.mark(
        row._id,
        `poll.votes.${ctx.user.id}`,
        wanted.length ? wanted : null,
      ),
    );
  },

  async "poll-option"(ctx, body) {
    const option = pollOptionOf(body.text, ctx.user.id);
    const { chat, row } = await openForAction(
      ctx,
      body,
      (kind) => kind === "poll",
    );
    const { options } = row.poll;
    if (options.length >= MAX_POLL_OPTIONS)
      throw fail(`Bình chọn có tối đa ${MAX_POLL_OPTIONS} lựa chọn.`, 409);
    if (options.some(({ text }) => text === option.text))
      throw fail("Lựa chọn này đã có.", 409);
    return showChange(
      ctx,
      chat,
      await ctx.connection.chat.addPollOption(row._id, option),
    );
  },

  /** Searches one conversation, or without `with` all of the user's. */
  async search(ctx, body) {
    const { connection, user } = ctx;
    const text = textOf(body.text, {
      max: 80,
      message: "Nội dung tìm cần 1–80 ký tự.",
    });
    if (ctx.limited("search"))
      throw fail("Bạn tìm quá nhanh. Hãy chờ một phút.", 429);
    const conversations =
      body.with === undefined
        ? await connection.chat.conversationsOf(user.id)
        : [(await openChat(ctx, chatIdOf(body.with))).conversation];
    const idOf = new Map(
      conversations.map(({ _id, kind, participants }) => [
        _id,
        kind === "group" ? _id : participants.find((id) => id !== user.id),
      ]),
    );
    const found = await connection.chat.search(conversations, user.id, text);
    return {
      results: found.map(({ conversationId, message }) => ({
        with: idOf.get(conversationId),
        message,
      })),
    };
  },

  async media(ctx, body) {
    const kinds = {
      media: ["image", "video"],
      files: ["file", "audio"],
      links: null,
    };
    const kind = choiceOf(body.kind, Object.keys(kinds), "Loại không hợp lệ.");
    const before = pageIdOf(body.before);
    const chat = await openChat(ctx, chatIdOf(body.with));
    return ctx.connection.chat.media(
      chat.conversation,
      ctx.user.id,
      kinds[kind],
      before,
    );
  },

  async "link-preview"(ctx, body) {
    if (ctx.limited("search"))
      throw fail("Bạn thao tác quá nhanh. Hãy chờ một phút.", 429);
    const url =
      typeof body.url === "string" ? body.url.trim().slice(0, 500) : "";
    if (!/^https?:\/\//i.test(url)) return { preview: null };
    try {
      return { preview: await fetchLinkPreview(url) };
    } catch {
      return { preview: null };
    }
  },
};
