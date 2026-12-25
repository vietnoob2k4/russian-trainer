import "@/styles/globals.css";
import "@/styles/tokens.css";
import "@/styles/themes.css";
import "@/styles/responsive.css";
import "@/styles/chat.css";
import "@/styles/season.css";
import "@/styles/blog-scene.css";
import "@/styles/inbox.css";
import "@/styles/phone.css";
import dynamic from "next/dynamic";
import { Inter, Noto_Serif } from "next/font/google";
import { TrainerProvider } from "@/providers/trainer-provider";
import { CallProvider } from "@/providers/call-provider";
import { ChatProvider } from "@/providers/chat-provider";
import { AppShell } from "@/components/layout/app-shell";
import { PwaRegister } from "@/components/layout/pwa-register";
import { ScrollDirection } from "@/components/layout/scroll-direction";

const inter = Inter({
  subsets: ["latin", "vietnamese", "cyrillic"],
  display: "swap",
  variable: "--font-sans",
});

const russoSerif = Noto_Serif({
  subsets: ["latin", "vietnamese", "cyrillic"],
  weight: ["700"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-russo-serif",
});

const AssistantWidget = dynamic(() =>
  import("@/components/assistant/assistant-widget").then(
    (m) => m.AssistantWidget,
  ),
);
const CallScreen = dynamic(() =>
  import("@/components/chat/call-screen").then((m) => m.CallScreen),
);
const ChatWidget = dynamic(() =>
  import("@/components/chat/chat-widget").then((m) => m.ChatWidget),
);

const BOOT_SCRIPT = `(() => {
  try {
    var r = document.documentElement;
    var t = localStorage.getItem("russo.theme");
    if (t === "red-gold" || t === "christmas" || t === "tet" || t === "halloween" || t === "new-year" || t === "mid-autumn") {
      r.dataset.theme = t;
    } else {
      r.dataset.theme = "default";
    }
    var l = localStorage.getItem("russo.lang");
    if (l === "ru") {
      r.lang = "ru";
      r.dataset.lang = "ru";
    } else if (l === "vi-ru") {
      r.lang = "vi";
      r.dataset.lang = "vi-ru";
    }
  } catch (e) {}
})();`;

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#851525",
};

export const metadata = {
  title: "Russo · Luyện tiếng Nga mỗi ngày",
  applicationName: "Russo",
  description:
    "Luyện tiếng Nga A1–C2, kho đề MongoDB, thi và luyện tập với giải thích bằng tiếng Việt.",
  appleWebApp: {
    capable: true,
    title: "Russo",
    statusBarStyle: "default",
  },
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
};
export default function RootLayout({ children }) {
  return (
    <html
      lang="vi"
      className={`${inter.variable} ${russoSerif.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body>
        <TrainerProvider>
          <ChatProvider>
            <CallProvider>
              <AppShell>{children}</AppShell>
              <ScrollDirection />
              <AssistantWidget />
              <ChatWidget />
              <CallScreen />
              <PwaRegister />
            </CallProvider>
          </ChatProvider>
        </TrainerProvider>
      </body>
    </html>
  );
}
