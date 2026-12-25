const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Pure SM-2 spaced repetition step.
 * `quality`: 1 = Again, 3 = Hard, 4 = Good, 5 = Easy.
 */
export function scheduleSm2(card = {}, quality, nowMs = Date.now()) {
  const q = [1, 3, 4, 5].includes(quality) ? quality : 4;
  let ease = Number.isFinite(card.easeFactor) ? card.easeFactor : 2.5;
  let reps = Number.isInteger(card.repetitions) ? card.repetitions : 0;
  let intervalDays = Number.isFinite(card.intervalDays)
    ? card.intervalDays
    : 0;
  let dueMs;

  if (q === 1) {
    reps = 0;
    intervalDays = 0;
    ease = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
    dueMs = nowMs + 10 * MINUTE_MS;
  } else if (q === 3) {
    intervalDays = reps === 0 ? 1 : Math.max(1, Math.round(intervalDays * 1.2));
    reps += 1;
    ease = Math.max(1.3, Number((ease - 0.15).toFixed(2)));
    dueMs = nowMs + intervalDays * DAY_MS;
  } else if (q === 4) {
    intervalDays =
      reps === 0 ? 1 : reps === 1 ? 6 : Math.round(intervalDays * ease);
    reps += 1;
    dueMs = nowMs + intervalDays * DAY_MS;
  } else {
    intervalDays =
      reps === 0
        ? 4
        : reps === 1
          ? 10
          : Math.round(intervalDays * ease * 1.3);
    reps += 1;
    ease = Math.min(3.5, Number((ease + 0.15).toFixed(2)));
    dueMs = nowMs + intervalDays * DAY_MS;
  }

  return {
    easeFactor: ease,
    repetitions: reps,
    intervalDays,
    dueAt: new Date(dueMs),
    lastReviewedAt: new Date(nowMs),
    mastered: reps >= 2 && intervalDays >= 6,
  };
}

export function formatIntervalLabel(card, quality, lang = "vi-ru") {
  const nowMs = Date.now();
  const next = scheduleSm2(card, quality, nowMs);
  if (quality === 1 || next.intervalDays === 0) {
    return lang === "ru" ? "10 мин" : "10 phút";
  }
  const days = next.intervalDays;
  if (days >= 30) {
    const months = Math.round((days / 30) * 10) / 10;
    return lang === "ru" ? `${months} мес.` : `${months} tháng`;
  }
  return lang === "ru" ? `${days} дн.` : `${days} ngày`;
}
