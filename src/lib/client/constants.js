import { LEVELS } from "@/lib/shared/exercise-types";
import { formatDateByLang } from "@/lib/shared/i18n";

export const levels = LEVELS;
export const levelNames = [
  "Bắt đầu",
  "Sơ cấp",
  "Trung cấp",
  "Nâng cao",
  "Cao cấp",
  "Thành thạo",
];
export const descriptions = {
  A1: "Mới bắt đầu · Làm quen từ vựng, câu đơn và những tình huống hằng ngày.",
  A2: "Sơ cấp · Luyện biến cách, các thì và giao tiếp quen thuộc.",
  B1: "Trung cấp · Kể chuyện, bày tỏ ý kiến và sử dụng câu phức.",
  B2: "Trên trung cấp · Hiểu lập luận, sắc thái và cấu trúc nâng cao.",
  C1: "Cao cấp · Diễn đạt linh hoạt, chính xác trong nhiều ngữ cảnh.",
  C2: "Thành thạo · Phân tích sắc thái, dụng ý và phong cách ngôn ngữ.",
};
export const topics = [
  "Tổng hợp",
  "Danh từ & biến cách",
  "Đại từ & tính từ",
  "Số đếm & thời gian",
  "Giao tiếp hằng ngày",
  "Đọc hiểu",
  "Viết",
];
export const defaultSettings = {
  sessionMode: "practice",
  timeLimitMinutes: 0,
  profile: "mixed",
  level: "A1",
  count: 30,
  hints: true,
  mode: "sample",
  topic: "Tổng hợp",
};
export const formatDate = (value, lang = "vi-ru") =>
  formatDateByLang(value, lang);

/** Window event: the notifications of the signed-in user have changed. */
export const NOTIFICATIONS_EVENT = "russo-notifications-refresh";
