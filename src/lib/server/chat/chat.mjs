import { canMessage, hasPermissions } from "../../shared/permissions.js";

const MAX_TEXT = 2000;
const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });
const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

function personOf(value) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9-]{1,64}$/.test(value))
    throw fail("Người nhận không hợp lệ.");
  return value;
}

/** Everyone `user` may write to, plus everyone they already talked with. */
async function listPeople({ accounts, chat }, hub, user) {
  const [users, conversations] = await Promise.all([
    accounts.listUsers(),
    chat.conversationsOf(user.id),
  ]);
  return users
    .filter(
      (other) =>
        other.id !== user.id &&
        (conversations.has(other.id) || canMessage(user, other)),
    )
    .map((other) => {
      const canSend = canMessage(user, other);
      return {
        id: other.id,
        username: other.username,
        roles: other.roles,
        canSend,
        online: canSend && hub.isOnline(other.id),
        conversation: conversations.get(other.id) || null,
      };
    });
}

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

export async function handleChat(
  request,
  { connection, user, hub, reloadUser, rateLimited },
) {
  if (!hasPermissions(user, ["CHAT_USE"]))
    return json(
      {
        error: "Tài khoản của bạn chưa được cấp quyền nhắn tin.",
        code: "FORBIDDEN",
      },
      403,
    );
  const { accounts, chat } = connection;
  const action = new URL(request.url).pathname.slice("/api/chat/".length);
  if (action === "events") {
    if (request.method !== "GET")
      return json({ error: "Phương thức không hỗ trợ." }, 405);
    return (
      hub.open(user, reloadUser, request.signal) ||
      json({ error: "Bạn đang mở quá nhiều cửa sổ." }, 429)
    );
  }
  if (request.method !== "POST")
    return json({ error: "Phương thức không hỗ trợ." }, 405);
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body))
      throw fail("Dữ liệu không hợp lệ.");
    if (action === "people")
      return json({ people: await listPeople(connection, hub, user) });
    const otherId = personOf(body.with);
    if (action === "messages") {
      if (
        body.before !== undefined &&
        (typeof body.before !== "string" || body.before.length > 40)
      )
        throw fail("Trang không hợp lệ.");
      return json(await chat.messages(user.id, otherId, body.before));
    }
    if (action === "read") {
      await chat.markRead(user.id, otherId);
      hub.send(user.id, { type: "read", with: otherId });
      return json({ read: true });
    }
    if (action === "send") {
      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (!text || text.length > MAX_TEXT)
        throw fail(`Tin nhắn cần 1–${MAX_TEXT} ký tự.`);
      const other = (await accounts.listUsers()).find((u) => u.id === otherId);
      if (!other || !canMessage(user, other))
        throw fail("Bạn không thể nhắn tin cho tài khoản này.", 403);
      if (rateLimited())
        throw fail("Bạn nhắn quá nhanh. Hãy chờ một phút.", 429);
      const question = body.question
        ? await questionOf(connection.forUser(user.id), body.question)
        : undefined;
      const message = await chat.send(user.id, otherId, { text, question });
      hub.send(otherId, { type: "message", with: user.id, message });
      hub.send(user.id, { type: "message", with: otherId, message });
      return json({ message });
    }
    throw fail("Không tìm thấy chức năng.", 404);
  } catch (error) {
    return json(
      {
        error: error.status
          ? error.message
          : "Không gửi hoặc tải được tin nhắn. Hãy thử lại.",
      },
      error.status || 503,
    );
  }
}
