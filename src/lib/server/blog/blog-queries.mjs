import "server-only";
import { cache } from "react";
import { getBlogStore } from "../runtime.mjs";
import { getSeedBlogDocuments } from "../../shared/blog-seed-catalog.js";

export async function getInitialBlogListing() {
  try {
    const blog = await getBlogStore();
    if (blog) {
      const data = await blog.listPublic({
        limit: 200,
        offset: 0,
        summaryOnly: true,
      });
      return { ...data, fromDb: true };
    }
  } catch {
    // Fall back to bundled starter catalog if MongoDB is temporarily offline.
  }
  const posts = getSeedBlogDocuments();
  const categoryCounts = { all: posts.length };
  for (const post of posts) {
    categoryCounts[post.category] = (categoryCounts[post.category] || 0) + 1;
  }
  return {
    posts: posts.map(({ sectionsVi: _vi, sectionsRu: _ru, ...post }) => ({
      ...post,
      id: post.slug,
    })),
    total: posts.length,
    categoryCounts,
    hasMore: false,
    fromDb: false,
  };
}

export const getBlogPostForPage = cache(
  async function getBlogPostForPage(slug) {
    let post = null;
    let related = [];
    let fromDb = false;

    try {
      const blog = await getBlogStore();
      if (blog) {
        fromDb = true;
        post = await blog.getBySlug(slug);
        if (post) {
          const listing = await blog.listPublic({
            category: post.category,
            limit: 6,
          });
          related = listing.posts
            .filter((p) => p.slug !== post.slug)
            .slice(0, 2);
          if (related.length < 2) {
            const more = await blog.listPublic({ limit: 6 });
            for (const candidate of more.posts) {
              if (
                candidate.slug !== post.slug &&
                !related.some((item) => item.slug === candidate.slug)
              ) {
                related.push(candidate);
              }
              if (related.length >= 2) break;
            }
          }
        }
        return { post, related, fromDb };
      }
    } catch {
      // Fallback below if DB is unavailable
    }

    const all = getSeedBlogDocuments().map((item) => ({
      ...item,
      id: item.slug,
    }));
    post = all.find((item) => item.slug === slug) || null;
    if (post) {
      related = all.filter((item) => item.slug !== post.slug).slice(0, 2);
    }
    return { post, related, fromDb: false };
  },
);
