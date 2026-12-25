import { test } from "node:test";
import assert from "node:assert/strict";
import { createChatCrypto } from "../src/lib/server/chat/chat-crypto.mjs";
import { createChatStore } from "../src/lib/server/chat/chat-store.mjs";
import { messageText, summaryOf } from "../src/lib/shared/chat.js";
import {
  decryptE2eeText,
  deriveConversationKey,
  encryptE2eeText,
  publicKeyId,
  safetyFingerprint,
} from "../src/lib/client/e2ee.js";
import { fakeDatabase } from "./helpers/fake-database.mjs";

test("createChatCrypto encrypts with AES-256-GCM, reads legacy plaintext and handles wrong key", () => {
  const c1 = createChatCrypto("super-strong-chat-key-for-tests");
  const c2 = createChatCrypto("different-key");
  assert.equal(c1.enabled, true);

  const encA = c1.encrypt("Привет, как дела?");
  const encB = c1.encrypt("Привет, как дела?");
  assert.ok(encA.startsWith("enc1:"));
  assert.notEqual(encA, encB); // random IV per message
  assert.ok(!encA.includes("Привет"));
  assert.equal(c1.decrypt(encA), "Привет, как дела?");

  // Legacy plaintext passes through untouched.
  assert.equal(c1.decrypt("old plaintext"), "old plaintext");

  // Wrong key returns safe placeholder instead of crashing.
  assert.equal(c2.decrypt(encA), "[Không giải mã được tin nhắn]");

  // Unconfigured key is passthrough.
  const off = createChatCrypto("");
  assert.equal(off.enabled, false);
  assert.equal(off.encrypt("hello"), "hello");
  assert.equal(off.decrypt("hello"), "hello");
});

test("chat store encrypts cloud messages at rest while keeping reads and search working", async () => {
  const { db, rows } = fakeDatabase();
  const chat = createChatStore(db, Date.now, {
    encryptionKey: "a".repeat(64),
  });
  const conv = { _id: "u1:u2", participants: ["u1", "u2"] };

  // Insert one legacy plaintext message first.
  await db.collection("chat_messages").insertOne({
    _id: "0001",
    conversationId: conv._id,
    senderId: "u1",
    text: "Tin nhắn cũ chưa mã hóa",
    createdAt: new Date(),
  });

  const sent = await chat.add(conv, "u1", {
    text: "Học tiếng Nga mỗi ngày",
    replyTo: { id: "0001", from: "u1", kind: "text", text: "Trả lời bí mật" },
  });
  assert.equal(sent.text, "Học tiếng Nga mỗi ngày");

  // Raw DB documents hold ONLY ciphertext for the new message & lastMessage summary.
  const rawMsg = rows.chat_messages.find((m) => m._id === sent.id);
  assert.ok(rawMsg.text.startsWith("enc1:"));
  assert.ok(!rawMsg.text.includes("tiếng Nga"));
  assert.ok(rawMsg.replyTo.text.startsWith("enc1:"));

  const rawConv = rows.chat_conversations.find((c) => c._id === conv._id);
  assert.ok(rawConv.lastMessage.text.startsWith("enc1:"));

  // Reading through chat store decrypts transparently.
  const page = await chat.page(conv, "u2");
  assert.equal(page.messages[0].text, "Tin nhắn cũ chưa mã hóa");
  assert.equal(page.messages[1].text, "Học tiếng Nga mỗi ngày");
  assert.equal(page.messages[1].replyTo.text, "Trả lời bí mật");

  const loadedConv = await chat.conversation(conv._id);
  assert.equal(loadedConv.lastMessage.text, "Học tiếng Nga mỗi ngày");

  // Accent-free search still matches decrypted cloud messages.
  const hits = await chat.search([loadedConv], "u2", "tieng nga");
  assert.equal(hits.length, 1);
  assert.equal(hits[0].message.id, sent.id);

  // Edit re-encrypts text in DB.
  await chat.edit(
    { ...rawMsg, text: "Học tiếng Nga mỗi ngày" },
    "Đã chỉnh sửa bí mật",
    [],
  );
  const afterEdit = rows.chat_messages.find((m) => m._id === sent.id);
  assert.ok(afterEdit.text.startsWith("enc1:"));
  assert.ok(!afterEdit.text.includes("chỉnh sửa"));
  const pageAfter = await chat.page(conv, "u2");
  assert.equal(pageAfter.messages[1].text, "Đã chỉnh sửa bí mật");
});

test("1-1 E2EE Secret Chat uses ECDH P-256 + HKDF + AES-GCM and keeps server blind", async () => {
  // Generate real ECDH P-256 key pairs for Alice, Bob, and Eve (attacker).
  const gen = async () => {
    const pair = await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveBits"],
    );
    const fullPub = await crypto.subtle.exportKey("jwk", pair.publicKey);
    const pub = {
      kty: fullPub.kty,
      crv: fullPub.crv,
      x: fullPub.x,
      y: fullPub.y,
    };
    return { pub, priv: pair.privateKey, keyId: await publicKeyId(pub) };
  };
  const alice = await gen();
  const bob = await gen();
  const eve = await gen();

  // Both sides derive identical shared key & identical 60-digit safety fingerprint.
  const salt = "alice:bob";
  const keyAlice = await deriveConversationKey(alice.priv, bob.pub, salt);
  const keyBob = await deriveConversationKey(bob.priv, alice.pub, salt);
  const keyEve = await deriveConversationKey(eve.priv, alice.pub, salt);

  const fpAlice = await safetyFingerprint(alice.pub, bob.pub);
  const fpBob = await safetyFingerprint(bob.pub, alice.pub);
  assert.equal(fpAlice, fpBob);
  assert.equal(fpAlice.split(" ").length, 12);

  // Alice encrypts locally and sends ciphertext only.
  const sealed = await encryptE2eeText(
    keyAlice,
    "Секретное сообщение 123",
    alice.keyId,
    bob.keyId,
  );
  assert.equal(sealed.v, 1);

  const { db, rows } = fakeDatabase();
  const chat = createChatStore(db, Date.now, { encryptionKey: "server-key" });
  const conv = { _id: salt, participants: ["alice", "bob"], secretChat: true };
  const stored = await chat.add(conv, "alice", {
    text: "should-be-dropped",
    e2ee: sealed,
  });

  // Server never stores plaintext anywhere.
  assert.equal(stored.text, "");
  assert.deepEqual(stored.e2ee, sealed);
  const raw = rows.chat_messages[0];
  assert.equal(raw.text, "");
  assert.ok(!JSON.stringify(raw).includes("Секретное"));

  // Conversation list summary shows lock notice only.
  const summary = summaryOf(stored);
  assert.equal(summary.kind, "e2ee");
  assert.equal(summary.text, "");
  assert.match(
    messageText(summary, { me: "bob", lang: "vi-ru" }),
    /mã hóa đầu cuối/,
  );

  // Server search never returns E2EE messages.
  const found = await chat.search([conv], "bob", "Секретное");
  assert.equal(found.length, 0);

  // Bob decrypts; Eve fails cleanly.
  assert.equal(
    await decryptE2eeText(keyBob, stored.e2ee),
    "Секретное сообщение 123",
  );
  assert.equal(await decryptE2eeText(keyEve, stored.e2ee), null);
});
