/** Round initial of a person; the tone only depends on the name. */
export function ChatAvatar({ person }) {
  const tone =
    [...person.username].reduce((sum, c) => sum + c.codePointAt(0), 0) % 4;
  return (
    <span
      className={`chat-avatar tone-${tone} ${person.online ? "online" : ""}`}
      aria-hidden="true"
    >
      {person.username[0].toUpperCase()}
    </span>
  );
}
