import { Suspense } from "react";
import { AdminOperationsScreen } from "@/components/admin/admin-operations";

export const metadata = {
  title: "Quản lý Chức năng · Russo Admin",
};

export default function AdminOperationsPage() {
  return (
    <Suspense fallback={null}>
      <AdminOperationsScreen />
    </Suspense>
  );
}
