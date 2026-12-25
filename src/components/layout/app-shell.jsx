"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useTrainer } from "@/providers/trainer-provider";
import { canUseStudyRoutes } from "@/lib/shared/permissions";

const AuthScreen = dynamic(() =>
  import("@/components/auth/auth-screen").then((m) => m.AuthScreen),
);
const AppFrame = dynamic(() =>
  import("@/components/admin/admin-shell").then((m) => m.AppFrame),
);
const CyrillicKeyboard = dynamic(() =>
  import("@/components/exam/cyrillic-keyboard").then((m) => m.CyrillicKeyboard),
);

export function AppShell({ children }) {
  const pathname = usePathname();
  const trainer = useTrainer();
  const { status, setupSkipped, connected } = trainer;

  const isPublicBlog = pathname === "/" || pathname.startsWith("/blog");
  if (isPublicBlog) {
    return children;
  }

  if (!status && pathname !== "/login") {
    return (
      <main
        className="auth-stage"
        aria-busy="true"
        aria-label="Đang tải phiên đăng nhập"
      >
        <section className="auth-card auth-card-compact auth-loading">
          <span className="auth-spinner" aria-hidden="true" />
        </section>
      </main>
    );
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
      <AppFrame>{children}</AppFrame>
      {canUseStudyRoutes(trainer.user) && <CyrillicKeyboard />}
    </>
  );
}
