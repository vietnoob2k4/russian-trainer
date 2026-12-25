import { test } from "node:test";
import assert from "node:assert/strict";
import { createVocabStore } from "../src/lib/server/vocab/vocab-store.mjs";
import { scheduleSm2 } from "../src/lib/shared/sm2.js";
import {
  ASPECT_DRILLS,
  CASE_DRILLS,
  STRESS_DRILLS,
} from "../src/lib/shared/russian-drills.js";
import { fakeDatabase } from "./helpers/fake-database.mjs";

test("scheduleSm2 progresses intervals, handles lapses and bounds ease factor", () => {
  const t0 = Date.parse("2026-12-25T03:00:00Z");

  const good1 = scheduleSm2({}, 4, t0);
  assert.equal(good1.repetitions, 1);
  assert.equal(good1.intervalDays, 1);
  assert.equal(good1.mastered, false);

  const good2 = scheduleSm2(good1, 4, t0);
  assert.equal(good2.repetitions, 2);
  assert.equal(good2.intervalDays, 6);
  assert.equal(good2.mastered, true);

  const lapse = scheduleSm2(good2, 1, t0);
  assert.equal(lapse.repetitions, 0);
  assert.equal(lapse.intervalDays, 0);
  assert.equal(lapse.mastered, false);
  assert.equal(lapse.dueAt.getTime(), t0 + 10 * 60 * 1000);
  assert.equal(lapse.easeFactor, 2.3);

  const floor = scheduleSm2({ easeFactor: 1.35 }, 1, t0);
  assert.equal(floor.easeFactor, 1.3);

  const easy = scheduleSm2({ easeFactor: 3.45 }, 5, t0);
  assert.equal(easy.easeFactor, 3.5);
  assert.equal(easy.intervalDays, 4);
});

test("vocab store supports deduplicated add, user isolation, SM-2 review, update and delete", async () => {
  const { db } = fakeDatabase();
  let clock = Date.parse("2026-12-25T03:00:00Z");
  const vocab = createVocabStore(db, () => clock);
  await vocab.initialize();

  const alice = { id: "u-alice", username: "alice" };
  const bob = { id: "u-bob", username: "bob" };

  // Add word with stress mark.
  const first = await vocab.manage(alice, {
    action: "add",
    word: "молоко́",
    meaning: "sữa",
    phonetic: "ma-la-kó",
    level: "A1",
    source: "blog",
  });
  assert.equal(first.existed, false);

  // Adding same word without stress mark deduplicates cleanly.
  const dup = await vocab.manage(alice, {
    action: "add",
    word: "молоко",
    meaning: "sữa tươi",
  });
  assert.equal(dup.existed, true);
  assert.equal(dup.card.id, first.card.id);

  // Bob cannot see or delete Alice's word.
  const bobList = await vocab.manage(bob, { action: "list" });
  assert.equal(bobList.summary.total, 0);
  await assert.rejects(
    () => vocab.manage(bob, { action: "delete", id: first.card.id }),
    (err) => err.status === 404,
  );

  // Alice sees 1 due word.
  const dueBefore = await vocab.manage(alice, {
    action: "list",
    dueOnly: true,
  });
  assert.equal(dueBefore.total, 1);
  assert.equal(dueBefore.summary.due, 1);

  // First Good review schedules +1 day.
  const r1 = await vocab.manage(alice, {
    action: "review",
    id: first.card.id,
    quality: 4,
  });
  assert.equal(r1.card.dueNow, false);
  assert.equal(r1.card.intervalDays, 1);
  assert.equal(r1.card.mastered, false);

  // Advance clock 1 day -> word becomes due again.
  clock += 24 * 60 * 60 * 1000;
  const dueNextDay = await vocab.manage(alice, {
    action: "list",
    dueOnly: true,
  });
  assert.equal(dueNextDay.total, 1);

  // Second Good review -> mastered!
  const r2 = await vocab.manage(alice, {
    action: "review",
    id: first.card.id,
    quality: 4,
  });
  assert.equal(r2.card.mastered, true);
  assert.equal(r2.card.intervalDays, 6);

  // Update note and delete.
  const updated = await vocab.manage(alice, {
    action: "update",
    id: first.card.id,
    note: "Uống mỗi sáng",
  });
  assert.equal(updated.card.note, "Uống mỗi sáng");

  await vocab.manage(alice, { action: "delete", id: first.card.id });
  const after = await vocab.manage(alice, { action: "list" });
  assert.equal(after.summary.total, 0);
});

test("curated Russian drills have consistent answers and bilingual notes", () => {
  assert.ok(STRESS_DRILLS.length >= 12);
  for (const item of STRESS_DRILLS) {
    assert.ok(
      item.answerIndex >= 0 && item.answerIndex < item.syllables.length,
    );
    assert.ok(item.stressed && item.meaningVi && item.noteVi && item.noteRu);
  }
  assert.ok(CASE_DRILLS.length >= 10);
  for (const item of CASE_DRILLS) {
    assert.ok(item.options.includes(item.answer));
    assert.ok(item.explanationVi && item.explanationRu);
  }
  assert.ok(ASPECT_DRILLS.length >= 10);
  for (const item of ASPECT_DRILLS) {
    assert.ok(item.options.includes(item.answer));
    assert.ok(item.explanationVi && item.explanationRu);
  }
});
