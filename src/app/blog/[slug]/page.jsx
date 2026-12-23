import { notFound } from "next/navigation";
import { blogPosts, getBlogPost } from "@/lib/shared/blog-posts";
import { BlogPostScreen } from "@/components/blog/blog-post-screen";

export function generateStaticParams() {
  return blogPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) return { title: "Không tìm thấy bài viết · Russo" };
  return {
    title: `${post.title} · Russo Blog`,
    description: post.excerpt,
  };
}

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) notFound();
  return <BlogPostScreen post={post} />;
}
