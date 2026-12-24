import { Suspense } from "react";
import { AdminActivityScreen } from "@/components/admin/admin-activity";

export const metadata = {
  title: "Nhật ký hoạt động · Russo Admin",
};

export default function AdminActivityPage() {
  return (
    <Suspense fallback={null}>
      <AdminActivityScreen />
    </Suspense>
  );
}
