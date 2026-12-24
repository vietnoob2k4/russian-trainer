import "@/styles/globals.css";
import "@/styles/themes.css";
import "@/styles/responsive.css";
import "@/styles/chat.css";
import "@/styles/admin.css";
import "@/styles/season.css";
import "@/styles/menu.css";
import "@/styles/assistant.css";
import "@/styles/phone.css";
import { TrainerProvider } from "@/providers/trainer-provider";
import { ChatProvider } from "@/providers/chat-provider";
import { AssistantWidget } from "@/components/assistant/assistant-widget";
import { ChatWidget } from "@/components/chat/chat-widget";
import { AppShell } from "@/components/layout/app-shell";
import { ScrollDirection } from "@/components/layout/scroll-direction";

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
          <ChatProvider>
            <AppShell>{children}</AppShell>
            <ScrollDirection />
            <AssistantWidget />
            <ChatWidget />
          </ChatProvider>
        </TrainerProvider>
      </body>
    </html>
  );
}
