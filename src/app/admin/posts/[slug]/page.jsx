import { AdminPostReviewScreen } from "@/components/admin/admin-post-review";

export const metadata = {
  title: "Chi tiết duyệt bài · Russo Admin",
};

export default async function AdminPostDetailPage({ params }) {
  const { slug } = await params;
  return <AdminPostReviewScreen slug={slug} />;
}
