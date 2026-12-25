import { exerciseTypes } from "../../shared/exercise-types.js";
import { scenes } from "../media/illustrations.mjs";
const str = { type: "string" };
const object = (properties) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const questionSchema = object({
  prompt: str,
  context: str,
  type: { type: "string", enum: Object.keys(exerciseTypes) },
  options: { type: "array", items: str },
  answer: str,
  alternatives: { type: "array", items: str },
  hint: str,
  explanation: str,
  audioText: str,
  imageScene: { type: "string", enum: ["", ...Object.keys(scenes)] },
  tokens: { type: "array", items: str },
  rubric: str,
});
export const examSchema = object({
  title: str,
  questions: { type: "array", items: questionSchema },
});
export const gradeSchema = object({
  summary: str,
  items: {
    type: "array",
    items: object({
      id: { type: "integer" },
      score: { type: "number" },
      feedback: str,
      correction: str,
    }),
  },
});
/** `reason` lets a caller word the failure for its own page. */
const refusal = (reason, message) =>
  Object.assign(new Error(message), { reason, expose: true });
const exposed = (message) =>
  Object.assign(new Error(message), { expose: true });

export async function ai(
  env,
  instructions,
  input,
  schema,
  { timeoutMs = 90000 } = {},
) {
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + env.OPENAI_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: env.OPENAI_MODEL || "gpt-4.1-mini",
      store: false,
      instructions,
      input: JSON.stringify(input),
      text: {
        format: {
          type: "json_schema",
          name: "russian_practice",
          strict: true,
          schema,
        },
      },
      max_output_tokens: 6500,
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const failure = await res.json().catch(() => ({}));
    if (
      ["insufficient_quota", "credit_balance_exhausted"].includes(
        failure.error?.type,
      ) ||
      ["insufficient_quota", "credit_balance_exhausted"].includes(
        failure.error?.code,
      )
    )
      throw refusal(
        "quota",
        "Tài khoản OpenAI API đã hết credit hoặc đạt hạn mức chi tiêu. Kiểm tra mục Billing của OpenAI Platform; trong lúc đó bạn có thể chọn Bộ bài mẫu.",
      );
    if (res.status === 429)
      throw refusal(
        "busy",
        "AI đang giới hạn tốc độ. Hãy chờ một lúc rồi thử lại.",
      );
    if (res.status === 401)
      throw refusal(
        "key",
        "Khóa kết nối AI không hợp lệ hoặc đã hết hạn. Bạn vẫn có thể làm bài mẫu.",
      );
    throw exposed("Không kết nối được AI. Vui lòng kiểm tra cấu hình máy chủ.");
  }
  const data = await res.json();
  if (data.status !== "completed")
    throw exposed("AI chưa hoàn thành nội dung. Hãy thử lại.");
  const content = data.output
    ?.flatMap((x) => x.content || [])
    .filter((x) => x.type === "output_text")
    .map((x) => x.text)
    .join("");
  try {
    return JSON.parse(content);
  } catch {
    throw exposed("AI chưa trả về dữ liệu hợp lệ. Hãy thử lại.");
  }
}
