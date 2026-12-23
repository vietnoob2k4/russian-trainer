import { blogPosts } from "./blog-posts.js";
import { localizeBlogPost } from "./blog-posts-ru.js";
import { moreBlogPosts } from "./blog-catalog-more.js";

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

export function getSeedBlogDocuments() {
  const baseDocs = blogPosts.map((post) => {
    const ru = localizeBlogPost(post, "ru");
    return {
      slug: post.slug,
      category: post.category,
      categoryLabel: post.categoryLabel,
      categoryLabelRu:
        blogCategoryLabels[post.category]?.ru || ru.categoryLabel,
      level: post.level,
      readTimeVi: post.readTime,
      readTimeRu: ru.readTime,
      date: post.date,
      featured: !!post.featured,
      published: true,
      previewRu: post.previewRu,
      titleVi: post.title,
      excerptVi: post.excerpt,
      sectionsVi: post.sections,
      titleRu: ru.title,
      excerptRu: ru.excerpt,
      sectionsRu: ru.sections,
      source: "seed",
    };
  });
  return [
    ...baseDocs,
    ...moreBlogPosts.map((post) => ({ ...post, source: "seed" })),
  ];
}

export function resolveBlogPost(doc, lang = "vi-ru") {
  if (!doc) return null;
  if (!doc.titleVi && !doc.titleRu) {
    return localizeBlogPost(doc, lang);
  }
  const isRu = lang === "ru";
  const category = doc.category || "grammar";
  const catMeta = blogCategoryLabels[category];
  return {
    id: doc.id || doc._id || doc.slug,
    slug: doc.slug,
    category,
    categoryLabel: isRu
      ? doc.categoryLabelRu || catMeta?.ru || doc.categoryLabel
      : doc.categoryLabel || catMeta?.vi || doc.category,
    level: doc.level || "A1",
    readTime: isRu
      ? doc.readTimeRu || doc.readTimeVi || "5 мин чтения"
      : doc.readTimeVi || doc.readTime || "5 phút đọc",
    date: doc.date || "",
    featured: !!doc.featured,
    published: doc.published !== false,
    previewRu: doc.previewRu || "",
    title: isRu ? doc.titleRu || doc.titleVi : doc.titleVi || doc.titleRu,
    excerpt: isRu
      ? doc.excerptRu || doc.excerptVi
      : doc.excerptVi || doc.excerptRu,
    sections: isRu
      ? doc.sectionsRu?.length
        ? doc.sectionsRu
        : doc.sectionsVi || []
      : doc.sectionsVi || doc.sectionsRu || [],
    source: doc.source || "seed",
  };
}
