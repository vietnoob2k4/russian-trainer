"use client";

import { useState } from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { ChatIcon } from "@/components/chat/chat-icon";
import { languageOf, postParts, shortened } from "@/lib/client/social-text";
import { speakRussian } from "@/lib/client/speech";
import { pick } from "@/lib/shared/i18n";
import { PlaceLink } from "./social-parts";
import { useSocial } from "./social-provider";

const MAX_TRANSLATED = 1000;

/** What someone wrote, with links to sites, people and tags. */
export function SocialText({ text, isOpen = false, className = "" }) {
  const { lang } = useTrainer();
  const { people } = useSocial();
  const [opened, setOpened] = useState(isOpen);
  const short = opened ? null : shortened(text);
  const ids = new Map(
    Object.values(people).map(({ id, username }) => [
      username.toLowerCase(),
      id,
    ]),
  );
  return (
    <p
      className={`social-text ${className}`}
      lang={languageOf(text) || undefined}
    >
      {postParts(short ?? text, [...ids.keys()]).map(
        ({ type, value, href, tag }, i) => {
          if (type === "link")
            return (
              <a
                key={i}
                href={href}
                target="_blank"
                rel="noopener noreferrer nofollow"
              >
                {value}
              </a>
            );
          if (type === "text") return value;
          const to = tag
            ? { tag }
            : { user: ids.get(value.slice(1).toLowerCase()) };
          return (
            <PlaceLink key={i} to={to}>
              {value}
            </PlaceLink>
          );
        },
      )}
      {short && (
        <>
          …{" "}
          <button
            type="button"
            className="social-link"
            onClick={() => setOpened(true)}
          >
            {pick(lang, "Xem thêm", "Показать полностью")}
          </button>
        </>
      )}
    </p>
  );
}

/** Reads out what is in Russian and translates what the reader may not know. */
export function TextTools({ text }) {
  const { lang, api, status, user } = useTrainer();
  // Null, "" while it is on its way, or the translation.
  const [translation, setTranslation] = useState(null);
  const [error, setError] = useState("");
  const written = languageOf(text);
  const canTranslate =
    user &&
    status?.ai &&
    text.length <= MAX_TRANSLATED &&
    written === pick(lang, "ru", "vi");
  if (written !== "ru" && !canTranslate) return null;
  async function translate() {
    if (translation !== null) return setTranslation(null);
    setTranslation("");
    setError("");
    try {
      const answer = await api("/api/assistant", {
        text,
        lang,
        mode: "translate",
      });
      setTranslation(answer.translation);
    } catch (e) {
      setTranslation(null);
      setError(e.message);
    }
  }
  return (
    <div className="social-text-tools">
      {written === "ru" && (
        <button
          type="button"
          className="social-link"
          onClick={() => speakRussian(text)}
        >
          <ChatIcon name="listen" />
          {pick(lang, "Nghe", "Прослушать")}
        </button>
      )}
      {canTranslate && (
        <button
          type="button"
          className="social-link"
          disabled={translation === ""}
          onClick={translate}
        >
          <ChatIcon name="translate" />
          {translation
            ? pick(lang, "Ẩn bản dịch", "Скрыть перевод")
            : pick(lang, "Xem bản dịch", "Показать перевод")}
        </button>
      )}
      <div role="status">
        {translation && <p className="social-text">{translation}</p>}
        {error && <p className="social-error">{error}</p>}
      </div>
    </div>
  );
}
