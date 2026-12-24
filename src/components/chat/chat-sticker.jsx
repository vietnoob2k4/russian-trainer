import { STICKER_WORDS } from "@/lib/shared/chat";

/** A doll in the costume of one theme, with the word that fits its face. */
export function ChatSticker({ id }) {
  const [, set, face] = /^(.+)-(\d)$/.exec(id) || [];
  if (!set) return null;
  return (
    <span
      className={`chat-sticker is-${set}`}
      role="img"
      aria-label={STICKER_WORDS[face]}
      style={{
        "--face": face,
        backgroundImage: `url("/images/chat/${set}-doll.png")`,
      }}
    >
      <b lang="ru">{STICKER_WORDS[face]}</b>
    </span>
  );
}
