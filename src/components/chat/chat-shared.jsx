"use client";

import { useEffect, useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { postFileUrl } from "@/lib/client/chat-media";
import { pick } from "@/lib/shared/i18n";
import { socialPath, titleOf } from "@/lib/shared/social";
import { ChatIcon } from "./chat-icon";

/** What a message says about a post or story of the community, and the way there. */
export function ChatShared({ shared: { kind, id } }) {
  const { lang, api } = useTrainer();
  const { visit } = useChat();
  // Undefined while it is on its way, null when it is not for this reader.
  const [content, setContent] = useState();
  const [by, setBy] = useState("");
  useEffect(() => {
    let isOver = false;
    api("/api/social/card", { kind, id }).then(
      (answer) => {
        if (isOver) return;
        const found = answer[kind];
        setBy(answer.people.find((person) => person.id === found.by)?.username);
        setContent(found);
      },
      () => !isOver && setContent(null),
    );
    return () => {
      isOver = true;
    };
  }, [api, kind, id]);

  const isStory = kind === "story";
  if (!content)
    return (
      <div className="chat-shared is-empty">
        <span>
          <small>
            <ChatIcon name={isStory ? "camera" : "feed"} />
            {content === undefined
              ? pick(lang, "Đang tải…", "Загрузка…")
              : isStory
                ? pick(lang, "Tin đã hết hạn", "История недоступна")
                : pick(
                    lang,
                    "Bài viết không còn hoặc bạn không xem được",
                    "Запись удалена или вам недоступна",
                  )}
          </small>
        </span>
      </div>
    );
  const picture = isStory ? content.file : content.files?.[0];
  const url = picture && postFileUrl(picture.id);
  return (
    <button
      type="button"
      className="chat-shared"
      onClick={() =>
        visit(socialPath(isStory ? { user: content.by } : { post: id }))
      }
    >
      {picture?.kind === "image" && <img src={url} alt="" loading="lazy" />}
      {picture?.kind === "video" && (
        <video src={`${url}#t=0.1`} preload="metadata" muted playsInline />
      )}
      <span>
        <small>
          <ChatIcon name={isStory ? "camera" : "feed"} />
          {isStory
            ? pick(lang, `Tin của ${by}`, `История: ${by}`)
            : pick(lang, `Bài viết của ${by}`, `Запись: ${by}`)}
        </small>
        {(!isStory || content.text) && <p>{titleOf(content, lang)}</p>}
      </span>
    </button>
  );
}
