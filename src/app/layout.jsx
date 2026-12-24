import "@/styles/globals.css";
import "@/styles/themes.css";
import "@/styles/responsive.css";
import "@/styles/chat.css";
import "@/styles/chat-thread.css";
import "@/styles/call.css";
import "@/styles/admin.css";
import "@/styles/season.css";
import "@/styles/blog-scene.css";
import "@/styles/menu.css";
import "@/styles/inbox.css";
import "@/styles/assistant.css";
import "@/styles/login-masha.css";
import "@/styles/login-scene.css";
import "@/styles/login-ornament.css";
import "@/styles/social.css";
import "@/styles/phone.css";
import { TrainerProvider } from "@/providers/trainer-provider";
import { CallProvider } from "@/providers/call-provider";
import { ChatProvider } from "@/providers/chat-provider";
import { AssistantWidget } from "@/components/assistant/assistant-widget";
import { CallScreen } from "@/components/chat/call-screen";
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
            <CallProvider>
              <AppShell>{children}</AppShell>
              <ScrollDirection />
              <AssistantWidget />
              <ChatWidget />
              <CallScreen />
            </CallProvider>
          </ChatProvider>
        </TrainerProvider>
      </body>
    </html>
  );
}
