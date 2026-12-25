import { Suspense } from "react";
import { BlogScreen } from "@/components/blog/blog-screen";
import { getInitialBlogListing } from "@/lib/server/blog/blog-queries.mjs";

export const revalidate = 300;

export const metadata = {
  title: "Russo Blog · Tự học tiếng Nga mỗi ngày",
  description:
    "Blog chia sẻ kiến thức tự học tiếng Nga A1–C2: bảng chữ cái Cyrillic, 6 cách, thể động từ và giao tiếp thực tế.",
};

export default async function HomePage() {
  const initial = await getInitialBlogListing();
  return (
    <Suspense>
      <BlogScreen
        initialPosts={initial.posts}
        initialCounts={initial.categoryCounts}
        fromDb={initial.fromDb}
      />
    </Suspense>
  );
}
