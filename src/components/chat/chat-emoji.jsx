"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { EMOJI_GROUPS, recentEmoji, rememberEmoji } from "@/lib/client/emoji";
import { STICKERS } from "@/lib/shared/chat";
import { pick } from "@/lib/shared/i18n";
import { ChatSticker } from "./chat-sticker";

const RECENT = -1;
const DOLLS = -2;

/** Emoji by group and, where they can be sent, stickers. */
export function ChatEmoji({ onEmoji, onSticker }) {
  const { lang } = useTrainer();
  const [recent] = useState(recentEmoji);
  const [group, setGroup] = useState(recent.length ? RECENT : 0);
  const tabs = [
    recent.length && [RECENT, "🕘", pick(lang, "Dùng gần đây", "Недавние")],
    onSticker && [DOLLS, "🪆", pick(lang, "Nhãn dán", "Стикеры")],
    ...EMOJI_GROUPS.map(({ icon, name }, i) => [i, icon, pick(lang, ...name)]),
  ].filter(Boolean);
  const name = tabs.find(([key]) => key === group)[2];
  const shown = group === RECENT ? recent : EMOJI_GROUPS[group]?.emoji;
  return (
    <div className="chat-emoji">
      <div className="chat-emoji-tabs" role="tablist">
        {tabs.map(([key, icon, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={key === group}
            aria-label={label}
            title={label}
            onClick={() => setGroup(key)}
          >
            {icon}
          </button>
        ))}
      </div>
      <small>{name}</small>
      <div
        className={`chat-emoji-grid ${group === DOLLS ? "is-stickers" : ""}`}
        role="tabpanel"
        aria-label={name}
      >
        {group === DOLLS
          ? STICKERS.map((id) => (
              <button key={id} type="button" onClick={() => onSticker(id)}>
                <ChatSticker id={id} />
              </button>
            ))
          : shown.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  rememberEmoji(emoji);
                  onEmoji(emoji);
                }}
              >
                {emoji}
              </button>
            ))}
      </div>
    </div>
  );
}
