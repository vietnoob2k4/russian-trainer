import { createHash } from "node:crypto";

const digest = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

export const questionContentOf = (q) => ({
  prompt: q.prompt,
  context: q.context || "",
  type: q.type,
  options: [...(q.options || [])].sort(),
  answer: q.answer,
  alternatives: [...(q.alternatives || [])].sort(),
  hint: q.hint || "",
  explanation: q.explanation || "",
  ...Object.fromEntries(
    [
      "audioText",
      "audioId",
      "imageScene",
      "imageId",
      "tokens",
      "rubric",
      "evaluation",
    ]
      .filter((key) => q[key] !== undefined)
      .map((key) => [key, q[key]]),
  ),
});

export const questionRevisionId = (q) => "qv1-" + digest(questionContentOf(q));
