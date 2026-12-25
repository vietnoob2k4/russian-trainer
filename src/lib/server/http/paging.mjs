import { fail } from "./errors.mjs";

export function offsetOf(raw, max = 1000000) {
  const value = raw === undefined || raw === null || raw === "" ? 0 : raw;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > max) {
    throw fail("Trang không hợp lệ.", 400);
  }
  return parsed;
}

export function limitOf(raw, fallback = 20, max = 100) {
  const parsed = Math.trunc(Number(raw));
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(max, parsed);
}
