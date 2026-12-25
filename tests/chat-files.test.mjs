import test from "node:test";
import assert from "node:assert/strict";
import { sniffFile } from "../src/lib/server/chat/chat-files.mjs";
import { chatFixture } from "./helpers/chat-fixture.mjs";

const MB = 1024 * 1024;
const png = Buffer.concat([
  Buffer.from("89504e470d0a1a0a", "hex"),
  Buffer.alloc(40, 1),
]);
const read = async (response) => Buffer.from(await response.arrayBuffer());

test("only people in the conversation can open a file", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris, admin } = f;
  const { file } = (
    await anna.upload(png, { name: "Ảnh 1.png", width: 640, height: "x" })
  ).body;
  assert.deepEqual(file, {
    id: file.id,
    name: "Ảnh 1.png",
    width: 640,
    kind: "image",
    mime: "image/png",
    size: png.length,
  });
  const path = `/api/chat/files/${file.id}`;
  const open = async (who) => (await who.fetch(path)).status;
  // Until it is sent, it belongs to whoever uploaded it.
  assert.deepEqual([await open(anna), await open(teacher)], [200, 404]);
  const steal = { with: teacher.id, text: "", files: [file.id] };
  assert.equal((await boris.call("send", steal)).status, 404);
  const message = await anna.say(teacher.id, "", { files: [file.id] });
  assert.deepEqual(message.files, [file]);
  assert.equal((await anna.call("send", steal)).status, 404);
  assert.deepEqual(
    [await open(anna), await open(teacher), await open(boris)],
    [200, 200, 404],
  );
  assert.equal(await open(admin), 404);
  assert.equal(
    (await f.app.fetch(new Request(`http://localhost:4173${path}`))).status,
    401,
  );
  const response = await teacher.fetch(path);
  assert.deepEqual(await read(response), png);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.match(response.headers.get("content-disposition"), /^inline/);
  assert.equal(
    (await teacher.person(anna.id)).conversation.lastMessage.kind,
    "image",
  );
});

test("whatever is not a picture, sound or video is only downloaded", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna } = f;
  for (const [name, content] of [
    ["page.html", "<script>alert(1)</script>"],
    ["photo.png", '<svg xmlns="http://www.w3.org/2000/svg" onload="x"/>'],
  ]) {
    const { file } = (
      await anna.upload(Buffer.from(content), { name, type: "image/svg+xml" })
    ).body;
    assert.equal(file.kind, "file");
    await anna.say(teacher.id, "", { files: [file.id] });
    const { headers } = await teacher.fetch(`/api/chat/files/${file.id}`);
    assert.equal(headers.get("content-type"), "application/octet-stream");
    assert.match(headers.get("content-disposition"), /^attachment/);
    assert.equal(headers.get("x-content-type-options"), "nosniff");
    assert.match(headers.get("content-security-policy"), /sandbox/);
  }
  assert.equal((await anna.upload(png, { name: "a.exe" })).status, 400);
  assert.equal((await anna.upload(png, { name: "a.png.BAT " })).status, 400);
  assert.equal((await anna.upload(Buffer.alloc(0), {})).status, 400);
  const { file } = (
    await anna.upload(png, { name: `../\u202e\n${"x".repeat(200)}.png` })
  ).body;
  assert.ok(file.name.length <= 120 && file.name.endsWith(".png"));
  assert.ok(!/[/\\\n\u202e]/.test(file.name));
});

test("players get the part of a video they ask for", async (t) => {
  const f = await chatFixture(t);
  const { anna } = f;
  const video = Buffer.alloc(9 * MB, 7);
  video.write("\0\0\0\x18ftypisom", 0, "latin1");
  for (let i = 100; i < video.length; i += 4099) video[i] = i % 251;
  const { file } = (await anna.upload(video, { name: "v.mp4" })).body;
  assert.equal(file.mime, "video/mp4");
  const get = (range) =>
    anna.fetch(`/api/chat/files/${file.id}`, {
      headers: range ? { range } : {},
    });
  assert.ok((await read(await get())).equals(video));
  for (const [range, start, end] of [
    ["bytes=0-1", 0, 1],
    [`bytes=${4 * MB - 5}-${8 * MB + 5}`, 4 * MB - 5, 8 * MB + 5],
    [`bytes=${8 * MB}-`, 8 * MB, 9 * MB - 1],
    ["bytes=-10", 9 * MB - 10, 9 * MB - 1],
    [`bytes=5-${99 * MB}`, 5, 9 * MB - 1],
  ]) {
    const response = await get(range);
    assert.equal(response.status, 206, range);
    assert.equal(
      response.headers.get("content-range"),
      `bytes ${start}-${end}/${9 * MB}`,
    );
    assert.ok((await read(response)).equals(video.subarray(start, end + 1)));
  }
  assert.equal((await get(`bytes=${9 * MB}-`)).status, 416);
});

test("uploads are limited in size and in total", async (t) => {
  const f = await chatFixture(t, { maxBytes: 2 * MB });
  const { anna, clock } = f;
  const upload = async (size) =>
    (await anna.upload(Buffer.alloc(size, 1), { name: "a.bin" })).status;
  assert.equal(await upload(25 * MB + 1), 413);
  assert.equal(await upload(1.5 * MB), 200);
  assert.equal(await upload(MB), 507);
  assert.equal(await upload(0.5 * MB), 200);
  for (let i = 4; i < 30; i++) await upload(1);
  assert.equal(await upload(1), 429);
  // Never sent: they carry a date to be deleted by.
  const files = await f.db.collection("chat_files").find({}).toArray();
  assert.ok(files.every((file) => file.expiresAt > new Date(clock.now)));
});

test("a group photo is for its members", async (t) => {
  const f = await chatFixture(t);
  const { teacher, anna, boris, olga } = f;
  const id = await f.createGroup();
  const upload = async (bytes) =>
    (await teacher.upload(bytes, { name: "g.png" })).body.file.id;
  const setPhoto = (photo) =>
    teacher.call("group-photo", { with: id, photo }).then((r) => r.status);
  const first = await upload(png);
  assert.equal(await setPhoto(first), 200);
  assert.equal((await anna.person(id)).photo, first);
  const open = async (who, photo) =>
    (await who.fetch(`/api/chat/files/${photo}`)).status;
  assert.deepEqual(
    [await open(boris, first), await open(olga, first)],
    [200, 404],
  );
  const second = await upload(png);
  assert.equal(await setPhoto(second), 200);
  assert.deepEqual(
    [await open(anna, first), await open(anna, second)],
    [404, 200],
  );
  assert.equal(await setPhoto(await upload(Buffer.from("text"))), 400);
  assert.equal(await setPhoto("nope"), 400);
  assert.equal(await setPhoto(null), 200);
  assert.equal((await anna.person(id)).photo, null);
  assert.equal(await open(anna, second), 404);
});

test("types come from the content, not from the name", () => {
  const kinds = {
    "89504e470d0a1a0a00000000": ["", "image/png"],
    ffd8ffe000104a4649460001: ["", "image/jpeg"],
    "474946383961000000000000": ["", "image/gif"],
    "524946460000000057454250": ["", "image/webp"],
    "524946460000000057415645": ["", "audio/wav"],
    "1a45dfa30000000000000000": ["audio/webm", "audio/webm"],
    "1a45dfa30000000000000001": ["video/webm", "video/webm"],
    "4f6767530000000000000000": ["audio/ogg", "audio/ogg"],
    "0000001c667479706d703432": ["audio/mp4", "audio/mp4"],
    "00000018667479704d344120": ["", "audio/mp4"],
    "000000186674797068656963": ["image/heic", "application/octet-stream"],
    "494433040000000000000000": ["", "audio/mpeg"],
    "255044462d312e370a000000": ["image/png", "application/octet-stream"],
  };
  for (const [hex, [claimed, mime]] of Object.entries(kinds))
    assert.equal(sniffFile(Buffer.from(hex, "hex"), claimed).mime, mime, hex);
});

test("chat file store enforces per-owner quota and concurrent upload limit", async (t) => {
  const f = await chatFixture(t, { maxBytes: 10 * MB, maxPerOwner: 1 * MB });
  const { anna, boris } = f;
  assert.equal(
    (await anna.upload(Buffer.alloc(600 * 1024, 1), { name: "a1.bin" })).status,
    200,
  );
  assert.equal(
    (await anna.upload(Buffer.alloc(600 * 1024, 1), { name: "a2.bin" })).status,
    507,
  );
  // Another user can still upload within their own quota
  assert.equal(
    (await boris.upload(Buffer.alloc(600 * 1024, 1), { name: "b1.bin" }))
      .status,
    200,
  );

  // Concurrent uploads per user are capped at 2
  const slowStream = () =>
    new ReadableStream({
      start(controller) {
        controller.enqueue(png);
        setTimeout(() => controller.close(), 80);
      },
    });
  const [r1, r2, r3] = await Promise.all([
    anna.fetch("/api/chat/upload?name=s1.png", {
      method: "POST",
      body: slowStream(),
      duplex: "half",
    }),
    anna.fetch("/api/chat/upload?name=s2.png", {
      method: "POST",
      body: slowStream(),
      duplex: "half",
    }),
    anna.fetch("/api/chat/upload?name=s3.png", {
      method: "POST",
      body: slowStream(),
      duplex: "half",
    }),
  ]);
  const statuses = [r1.status, r2.status, r3.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 200, 429]);
});
