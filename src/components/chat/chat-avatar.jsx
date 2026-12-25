"use client";

import { useTrainer } from "@/providers/trainer-provider";
import { AvatarFrameArt } from "@/components/layout/avatar-frame-art";
import { resolveAvatarFrame } from "@/lib/shared/avatar-frames";
import { fileUrl } from "@/lib/client/chat-media";
import { titleOf } from "@/lib/client/chat-names";

const toneOf = (name) =>
  [...name].reduce((sum, c) => sum + c.codePointAt(0), 0) % 4;

function Face({ name, picture, className = "" }) {
  return (
    <span className={`${className} tone-${toneOf(name)}`}>
      {name[0].toUpperCase()}
      {picture && <img src={picture} alt="" loading="lazy" />}
    </span>
  );
}

/**
 * Picture of a person or a group, or their initial; the tone only depends on
 * the name. A group without a photo shows two of its people.
 */
export function ChatAvatar({ person }) {
  const { user } = useTrainer();
  const online = person.online ? "online" : "";
  const others =
    person.kind === "group" && !person.photo
      ? person.members.filter((member) => member.id !== user?.id).slice(0, 2)
      : [];
  if (others.length === 2)
    return (
      <span className={`chat-avatar is-pair ${online}`} aria-hidden="true">
        {others.map((member) => (
          <Face
            key={member.id}
            name={member.username}
            picture={member.avatar}
          />
        ))}
      </span>
    );
  const frame =
    person.kind === "group" ? "none" : resolveAvatarFrame(person.avatarFrame);
  const frameClass = frame !== "none" ? `has-frame frame-${frame}` : "";
  return (
    <span
      aria-hidden="true"
      className={`chat-avatar ${online} ${frameClass}`.trim()}
    >
      <Face
        className="chat-avatar-face"
        name={person.kind === "group" ? person.username : titleOf(person)}
        picture={person.photo ? fileUrl(person.photo) : person.avatar}
      />
      <AvatarFrameArt frame={frame} />
    </span>
  );
}
