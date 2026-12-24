"use client";

import {
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTrainer } from "@/providers/trainer-provider";
import { ChatAvatar } from "@/components/chat/chat-avatar";
import { mentionQuery } from "@/lib/client/chat-text";
import { pick } from "@/lib/shared/i18n";
import { fold } from "@/lib/shared/text-match";

const MAX_FOUND = 6;

/**
 * A text field that grows with what is written and completes the names of
 * `people` after an @. Its `ref` can `focus` it and `insert` something at the
 * cursor; `onEnter` makes Enter send, and Shift+Enter start a new line.
 */
export function SocialField({
  ref,
  value,
  onChange,
  people = [],
  onEnter,
  label,
  className = "",
  ...props
}) {
  const { lang } = useTrainer();
  const [cursor, setCursor] = useState(0);
  const [choice, setChoice] = useState(0);
  const field = useRef(null);
  // Where the cursor goes once the text it belongs to is in the field.
  const caret = useRef(null);
  const listId = useId();
  const query = mentionQuery(value, cursor);
  const found =
    query === null
      ? []
      : people
          .filter(({ username }) => fold(username).startsWith(fold(query)))
          .slice(0, MAX_FOUND);

  useLayoutEffect(() => {
    const element = field.current;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight + 2}px`;
    if (caret.current === null) return;
    element.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value]);

  function write(next, position) {
    setCursor(position);
    setChoice(0);
    onChange(next);
  }
  /** Puts something in at the cursor, in place of the `length` letters there. */
  function insert(text, length = 0) {
    const { selectionStart, selectionEnd } = field.current;
    const from = selectionStart - length;
    caret.current = from + text.length;
    write(
      value.slice(0, from) + text + value.slice(selectionEnd),
      caret.current,
    );
    // On a phone this would open the keyboard over the emoji.
    if (window.matchMedia("(hover: hover)").matches) field.current.focus();
  }
  const mention = ({ username }) => insert(`@${username} `, query.length + 1);
  useImperativeHandle(ref, () => ({
    focus: () => field.current.focus(),
    insert,
  }));

  function onKeyDown(e) {
    if (found.length) {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (step) {
        e.preventDefault();
        return setChoice((choice + step + found.length) % found.length);
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        return mention(found[choice]);
      }
      if (e.key === "Escape") {
        // Only the list closes, not the dialog around it.
        e.preventDefault();
        e.stopPropagation();
        return setCursor(0);
      }
    }
    // Enter also confirms a word in Vietnamese input methods.
    if (
      onEnter &&
      e.key === "Enter" &&
      !e.shiftKey &&
      !e.nativeEvent.isComposing
    ) {
      e.preventDefault();
      onEnter();
    }
  }
  return (
    <div className={`social-field ${className}`}>
      <textarea
        {...props}
        ref={field}
        value={value}
        rows={1}
        aria-label={label}
        aria-controls={found.length ? listId : undefined}
        aria-activedescendant={found.length ? `${listId}-${choice}` : undefined}
        onChange={(e) => write(e.target.value, e.target.selectionStart)}
        onSelect={(e) => setCursor(e.target.selectionStart)}
        onKeyDown={onKeyDown}
      />
      {found.length > 0 && (
        <ul
          id={listId}
          className="social-mentions"
          role="listbox"
          aria-label={pick(lang, "Nhắc đến", "Упомянуть")}
        >
          {found.map((person, i) => (
            <li
              key={person.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === choice}
              onPointerDown={(e) => {
                e.preventDefault();
                mention(person);
              }}
            >
              <ChatAvatar person={{ ...person, kind: "person" }} />
              <strong>@{person.username}</strong>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
