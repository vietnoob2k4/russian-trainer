import { notFound } from "next/navigation";
import { getBlogPostForPage } from "@/lib/server/blog/blog-queries.mjs";
import { BlogPostScreen } from "@/components/blog/blog-post-screen";

export const revalidate = 300;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { post } = await getBlogPostForPage(slug);
  if (!post) return { title: "Không tìm thấy bài viết · Russo" };
  return {
    title: `${post.titleVi || post.title} · Russo Blog`,
    description: post.excerptVi || post.excerpt,
  };
}

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const { post, related } = await getBlogPostForPage(slug);
  if (!post) notFound();
  return <BlogPostScreen post={post} related={related} />;
}
