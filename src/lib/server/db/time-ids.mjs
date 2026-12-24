import { randomBytes } from "node:crypto";

const prefixOf = (time) => time.toString(36).padStart(9, "0");

/** Makes ids that sort by time, which makes them paging cursors as well. */
export function createTimeIds(now = Date.now) {
  let lastTime = 0;
  return () => {
    lastTime = Math.max(now(), lastTime + 1);
    return `${prefixOf(lastTime)}-${randomBytes(6).toString("hex")}`;
  };
}

/** Comes before every id made at `time` or later. */
export const firstIdAt = (time) => prefixOf(Math.floor(time));
