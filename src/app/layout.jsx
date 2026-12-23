import "@/styles/globals.css";
import "@/styles/themes.css";
import "@/styles/responsive.css";
import { TrainerProvider } from "@/providers/trainer-provider";
import { AppShell } from "@/components/layout/app-shell";

export const metadata = {
  title: "Russo · Luyện tiếng Nga mỗi ngày",
  description:
    "Luyện tiếng Nga A1–C2, kho đề MongoDB, thi và luyện tập với giải thích bằng tiếng Việt.",
};
export default function RootLayout({ children }) {
  return (
    <html lang="vi">
      <body>
        <TrainerProvider>
          <AppShell>{children}</AppShell>
        </TrainerProvider>
      </body>
    </html>
  );
}
