"use client";

import { useEffect, useRef, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { fileUrl } from "@/lib/client/chat-media";
import { durationText } from "@/lib/shared/chat";
import { pick } from "@/lib/shared/i18n";
import { ChatIcon } from "./chat-icon";

const RATES = [1, 1.5, 2];
const FLAT = "3".repeat(28);
// The one that is playing; a second one stops it.
let playing = null;

/** Loudness over time as bars; `share` of them are already played. */
export function ChatWave({ peaks, share = 0 }) {
  return (
    <span className="chat-wave" aria-hidden="true">
      {[...peaks].map((peak, i) => (
        <i
          key={i}
          className={(i + 0.5) / peaks.length <= share ? "is-played" : ""}
          style={{ "--peak": Number(peak) / 9 }}
        />
      ))}
    </span>
  );
}

export function ChatVoice({ file }) {
  const { lang } = useTrainer();
  const audio = useRef(null);
  const [isPlaying, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [rate, setRate] = useState(1);
  // Recordings do not say how long they are until they were read to the end.
  const [length, setLength] = useState(file.seconds || 0);
  useEffect(
    () => () => {
      if (playing === audio.current) playing = null;
    },
    [],
  );

  function toggle() {
    const element = audio.current;
    if (!element.paused) return element.pause();
    if (playing !== element) playing?.pause();
    playing = element;
    element.playbackRate = rate;
    void element.play().catch(() => setPlaying(false));
  }
  const label = isPlaying
    ? pick(lang, "Tạm dừng", "Пауза")
    : pick(lang, "Nghe tin nhắn thoại", "Прослушать сообщение");
  return (
    <div className="chat-voice">
      <button
        type="button"
        className="chat-voice-play"
        aria-label={label}
        title={label}
        onClick={toggle}
      >
        <ChatIcon name={isPlaying ? "pause" : "play"} />
      </button>
      <label>
        <ChatWave
          peaks={file.peaks || FLAT}
          share={length ? time / length : 0}
        />
        <input
          type="range"
          min={0}
          max={length || 1}
          step={0.1}
          value={Math.min(time, length)}
          aria-label={pick(lang, "Vị trí nghe", "Позиция")}
          aria-valuetext={durationText(time)}
          onChange={(e) => {
            const next = Number(e.target.value);
            audio.current.currentTime = next;
            setTime(next);
          }}
        />
      </label>
      <span className="chat-voice-time">
        {durationText(isPlaying || time ? time : length)}
      </span>
      <button
        type="button"
        className="chat-voice-rate"
        aria-label={pick(lang, `Tốc độ ${rate} lần`, `Скорость ${rate}`)}
        onClick={() => {
          const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
          audio.current.playbackRate = next;
          setRate(next);
        }}
      >
        {rate}×
      </button>
      <audio
        ref={audio}
        src={fileUrl(file.id)}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setTime(0)}
        onTimeUpdate={(e) => !e.target.ended && setTime(e.target.currentTime)}
        onDurationChange={(e) =>
          Number.isFinite(e.target.duration) && setLength(e.target.duration)
        }
      />
    </div>
  );
}
