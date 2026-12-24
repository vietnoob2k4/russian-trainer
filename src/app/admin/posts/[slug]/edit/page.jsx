import { PostEditorScreen } from "@/components/admin/post-editor";

export const metadata = {
  title: "Sửa bài viết · Russo",
};

export default async function EditPostPage({ params }) {
  const { slug } = await params;
  return <PostEditorScreen slug={decodeURIComponent(slug)} />;
}
