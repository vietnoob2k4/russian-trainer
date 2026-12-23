import { exerciseTypes, profiles, skillLabels } from "./exercise-types.js";

export const LANG_STORAGE_KEY = "russo.lang";
export const DEFAULT_LANG = "vi-ru";

export function normalizeLang(value) {
  return value === "ru" ? "ru" : "vi-ru";
}

export function pick(lang, viText, ruText) {
  return lang === "ru" ? ruText : viText;
}

export const exerciseTypeLabelsRu = {
  choice: "Выбор ответа",
  reading_choice: "Чтение · выбор ответа",
  reading_short: "Чтение · краткий ответ",
  short: "Краткий ответ",
  cloze: "Заполнение пропуска",
  grammar: "Исправление грамматики",
  translation: "Перевод · составление фразы",
  writing: "Письмо · эссе",
  image_word: "Картинка · подбор слова",
  listening_choice: "Аудирование · тест",
  dictation: "Диктант",
  speaking: "Говорение по ситуации",
  ordering: "Порядок слов в предложении",
  dialogue: "Завершение диалога",
};

export const profileLabelsRu = {
  mixed: "Комплексный · Чтение, письмо, аудирование, говорение",
  reading: "Чтение и понимание",
  writing: "Письмо и перевод",
  listening: "Аудирование и диктант",
  speaking: "Говорение и диалог",
  grammar: "Грамматика и лексика",
  visual: "Слова по картинкам",
  choice: "Базовый тест",
};

export const skillLabelsRu = {
  reading: "Чтение",
  writing: "Письмо",
  listening: "Аудирование",
  speaking: "Говорение / диалог",
  language: "Грамматика и лексика",
  visual: "Слова по картинкам",
};

export const topicLabelsRu = {
  "Tổng hợp": "Общее",
  "Danh từ & biến cách": "Существительные и падежи",
  "Đại từ & tính từ": "Местоимения и прилагательные",
  "Số đếm & thời gian": "Числа и время",
  "Giao tiếp hằng ngày": "Повседневное общение",
  "Đọc hiểu": "Чтение",
  Viết: "Письмо",
};

export const levelNamesRu = [
  "Начальный",
  "Элементарный",
  "Базовый",
  "Средний",
  "Продвинутый",
  "Владение в совершенстве",
];

export const levelDescriptionsRu = {
  A1: "Начальный · Знакомство с базовой лексикой, простыми фразами и бытовыми ситуациями.",
  A2: "Элементарный · Практика падежей, времён и привычного повседневного общения.",
  B1: "Базовый · Рассказ о событиях, выражение мнения и сложные предложения.",
  B2: "Средний · Аргументация, оттенки смысла и продвинутые конструкции.",
  C1: "Продвинутый · Гибкое и точное выражение мыслей в разных стилях речи.",
  C2: "В совершенстве · Анализ нюансов, подтекста и стилистики языка.",
};

// Vietnamese labels live next to the type definitions in exercise-types.js;
// `fallback` is only used for keys neither language knows.
export function exerciseTypeLabel(type, lang, fallback = "") {
  const label =
    lang === "ru" ? exerciseTypeLabelsRu[type] : exerciseTypes[type]?.label;
  return label || fallback || type;
}

export function profileLabel(profile, lang, fallback = "") {
  const label =
    lang === "ru" ? profileLabelsRu[profile] : profiles[profile]?.label;
  return label || fallback || profile;
}

export function skillLabel(skill, lang, fallback = "") {
  const label = lang === "ru" ? skillLabelsRu[skill] : skillLabels[skill];
  return label || fallback || skill;
}

export function topicLabel(topic, lang) {
  if (lang === "ru") return topicLabelsRu[topic] || topic;
  return topic;
}

export function formatDateByLang(value, lang = DEFAULT_LANG) {
  if (!value) return lang === "ru" ? "Нет данных" : "Chưa có thông tin";
  return new Date(value).toLocaleString(lang === "ru" ? "ru-RU" : "vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
  });
}
