import { createHash } from "node:crypto";

/** The `owner` that attempts, drafts and recordings of an account are saved by. */
export const ownerOf = (userId) =>
  createHash("sha256")
    .update(JSON.stringify(`app-user:${userId}`))
    .digest("hex");
