import { Suspense } from "react";
import { AdminExercisesScreen } from "@/components/admin/admin-exercises";

export const metadata = {
  title: "Quản lý bài tập · Russo Admin",
};

export default function AdminExercisesPage() {
  return (
    <Suspense fallback={null}>
      <AdminExercisesScreen />
    </Suspense>
  );
}
