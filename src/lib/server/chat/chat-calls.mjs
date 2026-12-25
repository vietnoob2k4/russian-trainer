import { randomBytes } from "node:crypto";
import { MAX_CALL } from "../../shared/chat.js";
import { fail } from "./chat-input.mjs";

const RING_MS = 45000;
// A phone that changes networks reconnects within this time.
const GRACE_MS = 12000;

/**
 * Calls of this process. Sound and picture go straight from browser to
 * browser; the server only knows who is in a call and passes on the signals
 * that connect them. Every change sends the whole state, so a client that
 * missed one is right again after the next.
 */
export function createCalls({
  hub,
  now = Date.now,
  ringMs = RING_MS,
  graceMs = GRACE_MS,
}) {
  // One call per conversation, by the key of the conversation.
  const calls = new Map();

  const viewOf = (call) => ({
    id: call.id,
    video: call.video,
    by: call.by,
    since: call.answeredAt,
    ringing: [...call.ringing],
    peers: call.members.map(({ userId, client }) => ({ userId, client })),
  });

  function tell(call, view = viewOf(call)) {
    const { participants } = call.chat.conversation;
    for (const userId of participants)
      hub.send(userId, "call", {
        with: call.chat.addressFor(userId),
        call: view,
      });
  }

  function end(call, status = call.answeredAt ? "ended" : "missed") {
    if (calls.get(call.key) !== call) return;
    calls.delete(call.key);
    clearTimeout(call.timer);
    tell(call, null);
    // The call is over whether or not its message can be updated.
    void call
      .settle({
        status,
        seconds: call.answeredAt
          ? Math.round((now() - call.answeredAt) / 1000)
          : 0,
      })
      .catch(() => {});
  }

  function remove(call, isLeaving) {
    const left = call.members.filter((member) => !isLeaving(member));
    if (left.length === call.members.length) return;
    call.members = left;
    // Between two people a call is over without the other; a group may wait.
    const enough = call.answeredAt && !call.chat.isGroup ? 2 : 1;
    if (left.length < enough) end(call);
    else tell(call);
  }

  function assertFree(user, key) {
    for (const call of calls.values())
      if (
        call.key !== key &&
        call.members.some((member) => member.userId === user.id)
      )
        throw fail("Bạn đang ở trong một cuộc gọi khác.", 409);
  }

  const inCall = (call, id) => {
    if (!call || (id && call.id !== id))
      throw fail("Cuộc gọi đã kết thúc.", 410);
    return call;
  };

  hub.onGone((userId, client) => {
    if (!client) return;
    const isGone = (member) =>
      member.userId === userId && member.client === client;
    for (const call of calls.values())
      if (call.members.some(isGone))
        setTimeout(() => {
          if (!hub.hasClient(userId, client)) remove(call, isGone);
        }, graceMs).unref?.();
  });

  hub.onSignal(({ user, client }, { to, data }) => {
    for (const call of calls.values()) {
      const isIn = (id, test) =>
        call.members.find((m) => m.client === id && test(m.userId));
      if (!isIn(client, (userId) => userId === user.id)) continue;
      const target = isIn(to, () => true);
      if (target) hub.send(target.userId, "signal", { from: client, data }, to);
      return;
    }
  });

  return {
    of(key) {
      const call = calls.get(key);
      return call ? viewOf(call) : null;
    },
    /** `settle` is called once with how the call ended. */
    start(user, client, chat, { id, video, settle }) {
      const key = chat.conversation._id;
      assertFree(user, key);
      if (calls.has(key)) throw fail("Đang có cuộc gọi ở đây rồi.", 409);
      const call = {
        id,
        key,
        chat,
        video,
        by: user.id,
        settle,
        answeredAt: null,
        members: [{ userId: user.id, client }],
        ringing: new Set(
          chat.conversation.participants.filter((other) => other !== user.id),
        ),
      };
      calls.set(key, call);
      call.timer = setTimeout(() => {
        call.ringing.clear();
        if (call.answeredAt) tell(call);
        else end(call);
      }, ringMs);
      call.timer.unref?.();
      tell(call);
      return viewOf(call);
    },
    join(user, client, chat, id) {
      const call = inCall(calls.get(chat.conversation._id), id);
      assertFree(user, call.key);
      // Joining from another tab or device moves the person there.
      const others = call.members.filter((m) => m.userId !== user.id);
      if (others.length >= MAX_CALL)
        throw fail(`Cuộc gọi đã đủ ${MAX_CALL} người.`, 409);
      call.chat = chat;
      call.members = [...others, { userId: user.id, client }];
      call.ringing.delete(user.id);
      if (others.length) call.answeredAt ||= now();
      tell(call);
      return viewOf(call);
    },
    leave(user, client, chat) {
      const call = calls.get(chat.conversation._id);
      if (call)
        remove(call, (m) => m.userId === user.id && m.client === client);
    },
    decline(user, chat) {
      const call = calls.get(chat.conversation._id);
      if (!call?.ringing.delete(user.id)) return;
      if (chat.isGroup) tell(call);
      else end(call, "declined");
    },
    /** Someone who left the group also leaves its call. */
    expel(key, userId) {
      const call = calls.get(key);
      if (!call) return;
      if (call.chat?.conversation?.participants) {
        call.chat = {
          ...call.chat,
          conversation: {
            ...call.chat.conversation,
            participants: call.chat.conversation.participants.filter(
              (id) => id !== userId,
            ),
          },
        };
      }
      call.ringing.delete(userId);
      remove(call, (member) => member.userId === userId);
    },
    newId: () => randomBytes(12).toString("hex"),
    close() {
      for (const call of calls.values()) clearTimeout(call.timer);
      calls.clear();
    },
  };
}
