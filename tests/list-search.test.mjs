import { test } from "node:test";
import assert from "node:assert/strict";
import service from "../src/lib/server/exam/exam-service.mjs";
import { createExamStore } from "../src/lib/server/db/database.mjs";
import { ownerOf } from "../src/lib/server/db/owner.mjs";
import { foundIn } from "../src/lib/shared/text-match.js";
import { fakeDatabase } from "./helpers/fake-database.mjs";

const { db, rows } = fakeDatabase();
const store = createExamStore(db, "app-user:learner");
const day = (n) => new Date(Date.UTC(2026, 11, n % 28, n));

for (let i = 0; i < 50; i++) {
  const level = i % 2 ? "A1" : "B1";
  rows.exams.push({
    _id: `exam-${i}`,
    version: 1,
    level,
    topic: i < 25 ? "Du lịch" : "Gia đình",
    title: `Đề số ${i}`,
    count: 30,
    createdAt: day(i),
    // Exams from before the skill profiles have none.
    ...(i % 5 ? { profile: "listening" } : {}),
  });
  rows.attempts.push({
    _id: `attempt-${i}`,
    owner: ownerOf(i === 49 ? "other" : "learner"),
    exam: {
      title: i < 25 ? "Ngữ pháp · Giống của danh từ" : "Nghe hiểu",
      level,
      ...(i % 3 ? { sessionMode: i % 3 === 1 ? "exam" : "practice" } : {}),
    },
    result: { score: 80 },
    completedAt: day(i),
  });
}

async function list(kind, body) {
  const response = await service.fetch(
    new Request(`http://localhost:4173/api/${kind}`, {
      method: "POST",
      headers: {
        origin: "http://localhost:4173",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }),
    { EXAM_STORE: store },
  );
  return { status: response.status, ...(await response.json()) };
}

test("the saved exams are searched over all pages, accents aside", async () => {
  const first = await list("exams", { search: "gia dinh" });
  const second = await list("exams", { search: "gia dinh", offset: 20 });
  assert.equal(first.exams.length, 20);
  assert.equal(first.hasMore, true);
  assert.equal(second.exams.length, 5);
  assert.equal(second.hasMore, false);
  assert.ok(
    [...first.exams, ...second.exams].every((e) => e.topic === "Gia đình"),
  );

  const both = await list("exams", { search: "đề LỊCH b1" });
  assert.equal(both.exams.length, 13);
  assert.equal((await list("exams", { search: "không có" })).exams.length, 0);
});

test("the saved exams are filtered by level and skill", async () => {
  const a1 = await list("exams", { level: "A1", search: "du lich" });
  assert.equal(a1.exams.length, 12);
  assert.ok(a1.exams.every((e) => e.level === "A1"));
  const reading = await list("exams", { profile: "reading" });
  assert.equal(reading.exams.length, 0);
  const listening = await list("exams", { profile: "listening", offset: 20 });
  assert.equal(listening.exams.length, 20);
  // An exam without a profile is shown as "choice", so it is found as one.
  const choice = await list("exams", { profile: "choice" });
  assert.equal(choice.exams.length, 10);
});

test("the history is searched and filtered for its owner only", async () => {
  const grammar = await list("history", { search: "giong danh tu" });
  assert.equal(grammar.attempts.length, 20);
  assert.equal(grammar.hasMore, true);
  const exams = await list("history", { sessionMode: "exam", level: "A1" });
  assert.ok(exams.attempts.length);
  assert.ok(exams.attempts.every((a) => a.sessionMode === "exam"));
  // Older attempts without a mode count as practice.
  const practice = await list("history", { sessionMode: "practice" });
  assert.ok(practice.attempts.some((a) => !a.sessionMode));
  const mine = await list("history", { offset: 40 });
  assert.equal(mine.attempts.length, 9);
});

test("filters that are not valid are refused", async () => {
  for (const body of [
    { search: { $ne: "" } },
    { search: "x".repeat(121) },
    { level: "Z9" },
    { level: { $ne: "" } },
  ])
    for (const kind of ["exams", "history"])
      assert.equal((await list(kind, body)).status, 400);
  assert.equal((await list("exams", { profile: "none" })).status, 400);
  assert.equal((await list("history", { sessionMode: "none" })).status, 400);
});

test("foundIn wants every word, in any order", () => {
  assert.ok(foundIn(["Đề mẫu", undefined, "A1"], "a1 de"));
  assert.ok(foundIn(["Метро́"], "метро"));
  assert.ok(foundIn(["Đề mẫu"], "  "));
  assert.ok(!foundIn(["Đề mẫu"], "de b2"));
});
