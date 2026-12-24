"use client";

import { usePathname } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { AuthScreen } from "@/components/auth/auth-screen";
import { CyrillicKeyboard } from "@/components/exam/cyrillic-keyboard";
import { canUseStudyRoutes } from "@/lib/shared/permissions";
import { AdminShell } from "@/components/admin/admin-shell";

export function AppShell({ children }) {
  const pathname = usePathname();
  const trainer = useTrainer();
  const { status, setupSkipped, connected } = trainer;

  const isPublicBlog = pathname === "/" || pathname.startsWith("/blog");
  if (isPublicBlog) {
    return children;
  }

  const showAuthScreen =
    pathname === "/login" ||
    !status ||
    (!connected && !setupSkipped) ||
    (status.authRequired && !trainer.user);
  if (showAuthScreen) {
    return <AuthScreen />;
  }

  return (
    <>
      <AdminShell>{children}</AdminShell>
      {canUseStudyRoutes(trainer.user) && <CyrillicKeyboard />}
    </>
  );
}
