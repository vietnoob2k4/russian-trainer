"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { ChatIcon } from "@/components/chat/chat-icon";
import { ChatViewer } from "@/components/chat/chat-files";
import { postFileUrl } from "@/lib/client/chat-media";
import { pick } from "@/lib/shared/i18n";

const SHOWN = 5;

/** Up to five pictures and videos of a post; a click shows them all large. */
export function SocialMedia({ files, by }) {
  const { lang } = useTrainer();
  const [open, setOpen] = useState(null);
  const shown = files.slice(0, SHOWN);
  const rest = files.length - shown.length;
  const [only] = files;
  const ratio = only.width && only.height ? only.width / only.height : 4 / 3;
  return (
    <div
      className="social-media"
      data-count={shown.length}
      // Keeps its place while the picture is still loading.
      style={files.length === 1 ? { "--ratio": ratio } : undefined}
    >
      {shown.map((file, i) => {
        const place = files.length > 1 ? ` ${i + 1}/${files.length}` : "";
        return (
          <button
            key={file.id}
            type="button"
            aria-label={
              file.kind === "video"
                ? pick(lang, `Mở video${place}`, `Открыть видео${place}`)
                : pick(
                    lang,
                    `Ảnh${place} của ${by}, mở lớn`,
                    `Фото${place}, ${by}: открыть`,
                  )
            }
            onClick={() => setOpen(i)}
          >
            {file.kind === "video" ? (
              <>
                <video
                  src={`${postFileUrl(file.id)}#t=0.1`}
                  preload="metadata"
                  muted
                  playsInline
                  tabIndex={-1}
                />
                <span className="chat-play">
                  <ChatIcon name="play" />
                </span>
              </>
            ) : (
              <img src={postFileUrl(file.id)} alt="" loading="lazy" />
            )}
            {rest > 0 && i === SHOWN - 1 && (
              <span className="social-media-rest">+{rest}</span>
            )}
          </button>
        );
      })}
      {open !== null && (
        <ChatViewer
          files={files.map((file) => ({ ...file, url: postFileUrl(file.id) }))}
          start={open}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}
