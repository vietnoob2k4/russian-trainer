export default function manifest() {
  return {
    name: "Russo · Luyện tiếng Nga mỗi ngày",
    short_name: "Russo",
    description:
      "Luyện tiếng Nga A1–C2, Flashcard SRS, Drill trọng âm & 6 cách, lớp học và nhắn tin bảo mật.",
    start_url: "/portal",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#faf5ef",
    theme_color: "#851525",
    lang: "vi",
    categories: ["education", "books"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Sổ từ vựng & Drill",
        short_name: "Từ vựng",
        url: "/vocab",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Ngân hàng câu sai",
        short_name: "Câu sai",
        url: "/mistakes",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Tin nhắn",
        short_name: "Chat",
        url: "/messages",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Blog tiếng Nga",
        short_name: "Blog",
        url: "/",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}
