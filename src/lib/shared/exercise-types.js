export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

export const exerciseTypes = {
  choice: { label: "Trắc nghiệm", skill: "language", choice: true },
  reading_choice: {
    label: "Đọc hiểu · trắc nghiệm",
    skill: "reading",
    choice: true,
  },
  reading_short: { label: "Đọc hiểu · trả lời ngắn", skill: "reading" },
  short: { label: "Trả lời ngắn", skill: "writing" },
  cloze: { label: "Điền từ vào chỗ trống", skill: "language" },
  grammar: { label: "Sửa lỗi ngữ pháp", skill: "language" },
  translation: { label: "Dịch Việt → Nga", skill: "writing" },
  writing: { label: "Viết tự luận", skill: "writing", open: true },
  image_word: { label: "Nhìn ảnh · điền từ", skill: "visual" },
  listening_choice: {
    label: "Nghe hiểu · trắc nghiệm",
    skill: "listening",
    choice: true,
    audio: true,
  },
  dictation: { label: "Nghe · chép chính tả", skill: "listening", audio: true },
  speaking: { label: "Nói theo tình huống", skill: "speaking", open: true },
  ordering: { label: "Sắp xếp từ thành câu", skill: "language" },
  dialogue: { label: "Hoàn thành hội thoại", skill: "speaking" },
};
export const profiles = {
  mixed: {
    label: "Toàn diện · Nghe, nói, đọc, viết",
    types: Object.keys(exerciseTypes),
  },
  reading: { label: "Đọc hiểu", types: ["reading_choice", "reading_short"] },
  writing: { label: "Viết & dịch", types: ["writing", "translation", "short"] },
  listening: {
    label: "Nghe hiểu & chính tả",
    types: ["listening_choice", "dictation"],
  },
  speaking: { label: "Nói & hội thoại", types: ["speaking", "dialogue"] },
  grammar: {
    label: "Ngữ pháp & điền từ",
    types: ["grammar", "cloze", "ordering"],
  },
  visual: { label: "Nhìn ảnh điền từ", types: ["image_word"] },
  choice: { label: "Trắc nghiệm cơ bản", types: ["choice"] },
};
export const skillLabels = {
  reading: "Đọc",
  writing: "Viết",
  listening: "Nghe",
  speaking: "Nói / hội thoại",
  language: "Ngữ pháp & từ vựng",
  visual: "Từ vựng qua ảnh",
};
export const isChoice = (q) => !!exerciseTypes[q.type]?.choice;
export const isOpen = (q) => !!exerciseTypes[q.type]?.open;
export const isListening = (q) => !!exerciseTypes[q.type]?.audio;
