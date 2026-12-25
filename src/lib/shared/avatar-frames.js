export const AVATAR_FRAMES = [
  {
    id: "none",
    vi: "Mặc định",
    ru: "Без рамки",
  },
  {
    id: "peach",
    vi: "Hoa đào",
    ru: "Цветы весны",
  },
  {
    id: "lights",
    vi: "Dây đèn",
    ru: "Гирлянда",
  },
  {
    id: "spiderweb",
    vi: "Mạng nhện",
    ru: "Паутина",
  },
  {
    id: "holly",
    vi: "Vòng Noel",
    ru: "Венок",
  },
  {
    id: "gold",
    vi: "Nguyệt quế",
    ru: "Золотой лавр",
  },
  {
    id: "frost",
    vi: "Băng tuyết",
    ru: "Мороз",
  },
  {
    id: "soviet",
    vi: "Sao & Lúa",
    ru: "Звезда",
  },
];

export const AVATAR_FRAME_IDS = AVATAR_FRAMES.map((frame) => frame.id);

export function resolveAvatarFrame(id) {
  return AVATAR_FRAME_IDS.includes(id) ? id : "none";
}

export function avatarFrameMeta(id) {
  return AVATAR_FRAMES.find((frame) => frame.id === id) || AVATAR_FRAMES[0];
}
