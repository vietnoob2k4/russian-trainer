export const blogCategoryLabels = {
  pronunciation: {
    vi: "Phát âm & Chữ cái",
    ru: "Фонетика и алфавит",
  },
  grammar: {
    vi: "Ngữ pháp cốt lõi",
    ru: "Базовая грамматика",
  },
  conversation: {
    vi: "Giao tiếp thực tế",
    ru: "Живое общение",
  },
  roadmap: {
    vi: "Lộ trình & Phương pháp",
    ru: "План и методика",
  },
};

export const blogCategories = [
  { id: "all", label: "Tất cả" },
  { id: "pronunciation", label: "Phát âm & Chữ cái" },
  { id: "grammar", label: "Ngữ pháp cốt lõi" },
  { id: "conversation", label: "Giao tiếp thực tế" },
  { id: "roadmap", label: "Lộ trình & Phương pháp" },
];

export const categoryLabelsRu = {
  all: "Все статьи",
  pronunciation: "Фонетика и алфавит",
  grammar: "Базовая грамматика",
  conversation: "Живое общение",
  roadmap: "План и методика",
};

export const cefrMilestones = [
  ["A1", "Khởi đầu", "Bảng chữ cái, phát âm cơ bản, chào hỏi và câu đơn."],
  [
    "A2",
    "Nền tảng",
    "6 cách danh từ, thì quá khứ/tương lai, giao tiếp quen thuộc.",
  ],
  ["B1", "Độc lập", "Kể chuyện, bày tỏ quan điểm, đọc hiểu bài báo ngắn."],
  ["B2", "Vững vàng", "Thảo luận chủ đề xã hội, hiểu sắc thái và thể động từ."],
  ["C1", "Thành thạo", "Văn phong học thuật, thành ngữ và lập luận mạch lạc."],
  [
    "C2",
    "Tinh thông",
    "Sắc thái văn chương, diễn đạt tự nhiên như người bản xứ.",
  ],
];

export const cefrMilestonesRu = [
  ["A1", "Старт", "Алфавит, базовое чтение, приветствия и простые фразы."],
  ["A2", "База", "6 падежей, прошедшее и будущее время, бытовое общение."],
  ["B1", "Уверенность", "Пересказ событий, мнение, чтение небольших статей."],
  ["B2", "Свобода", "Обсуждение тем, оттенки смысла и видовые пары глаголов."],
  ["C1", "Продвинутый", "Академический стиль, идиомы и точная аргументация."],
  [
    "C2",
    "Свободное владение",
    "Литературные оттенки и речь уровня носителя языка.",
  ],
];

export const quickTips = [
  [
    "Аканье",
    "Nguyên âm О không mang trọng âm sẽ đọc mở nhẹ gần như А. Ví dụ: спасибо → spa-SI-ba.",
  ],
  [
    "3 chữ dễ nhầm nhất",
    "В = /v/, Н = /n/, Р = /r/. Hãy đọc to 10 biển hiệu tiếng Nga mỗi ngày để mắt quen phản xạ.",
  ],
  [
    "Луна & Солнце",
    "Trong từ «солнце» (mặt trời), chữ л bị câm nên đọc gọn là «sôn-xê». Đừng ngại tra trọng âm trước khi nói.",
  ],
];

export const quickTipsRu = [
  [
    "Аканье",
    "Безударная «о» звучит ближе к «а». Например: спасибо → спа-СИ-ба.",
  ],
  [
    "3 частые ловушки",
    "В = /в/, Н = /н/, Р = /р/. Читайте вслух вывески и заголовки, чтобы закрепить зрительный образ.",
  ],
  [
    "Луна и Солнце",
    "В слове «солнце» буква «л» не произносится («сон-цэ»). Проверяйте ударение и сложные сочетания.",
  ],
];

export const THEME_VOCAB_COUNTS = {
  default: 36,
  "red-gold": 36,
  christmas: 36,
  tet: 36,
  halloween: 36,
  "new-year": 36,
  "mid-autumn": 36,
};

export function themeVocabCountFor(theme) {
  return Object.hasOwn(THEME_VOCAB_COUNTS, theme)
    ? THEME_VOCAB_COUNTS[theme]
    : THEME_VOCAB_COUNTS.default;
}

export function getBlogMetadata(lang) {
  if (lang !== "ru") {
    return {
      categories: blogCategories,
      milestones: cefrMilestones,
      tips: quickTips,
    };
  }
  return {
    categories: blogCategories.map((c) => ({
      ...c,
      label: categoryLabelsRu[c.id] || c.label,
    })),
    milestones: cefrMilestonesRu,
    tips: quickTipsRu,
  };
}

export function localizeBlogDocument(post, lang) {
  if (!post) return post;
  if (post.titleVi === undefined && post.titleRu === undefined) return post;
  const isRu = lang === "ru";
  return {
    ...post,
    categoryLabel: isRu
      ? post.categoryLabelRu ||
        categoryLabelsRu[post.category] ||
        post.categoryLabel
      : post.categoryLabel,
    readTime: isRu
      ? post.readTimeRu || post.readTimeVi
      : post.readTimeVi || post.readTimeRu,
    title: isRu ? post.titleRu || post.titleVi : post.titleVi || post.titleRu,
    excerpt: isRu
      ? post.excerptRu || post.excerptVi
      : post.excerptVi || post.excerptRu,
    sections: isRu
      ? post.sectionsRu?.length
        ? post.sectionsRu
        : post.sectionsVi || []
      : post.sectionsVi || post.sectionsRu || [],
  };
}
