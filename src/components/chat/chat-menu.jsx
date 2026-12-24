"use client";

import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { ChatIcon } from "./chat-icon";

const GAP = 6;
const MARGIN = 8;
const FOCUSABLE = "button:not(:disabled), input, a[href]";

/**
 * A panel next to `anchor`, above everything else on the page. It closes on
 * Escape and on a press anywhere else.
 */
export function ChatPopover({
  anchor,
  onClose,
  label,
  role = "dialog",
  className = "",
  children,
}) {
  const panel = useRef(null);
  const close = useEffectEvent(onClose);

  useLayoutEffect(() => {
    const element = panel.current;
    element.showPopover?.();
    const place = () => {
      const box = anchor.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = element;
      const fitsBelow =
        box.bottom + GAP + height + MARGIN <= window.innerHeight;
      const top = fitsBelow ? box.bottom + GAP : box.top - GAP - height;
      // Towards the middle of the screen, where there is more room.
      const isLeft = box.left + box.right < window.innerWidth;
      const left = isLeft ? box.left : box.right - width;
      const keep = (value, size, room) =>
        Math.max(MARGIN, Math.min(value, room - size - MARGIN));
      element.style.top = `${keep(top, height, window.innerHeight)}px`;
      element.style.left = `${keep(left, width, window.innerWidth)}px`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(element);
    element.querySelector(FOCUSABLE)?.focus({ preventScroll: true });
    const onPress = (event) => {
      if (!element.contains(event.target) && !anchor.contains(event.target))
        close();
    };
    // Only the panel closes; the dialog or chat around it stays open.
    const onEscape = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    document.addEventListener("pointerdown", onPress, true);
    document.addEventListener("keydown", onEscape, true);
    window.addEventListener("resize", place);
    return () => {
      observer.disconnect();
      document.removeEventListener("pointerdown", onPress, true);
      document.removeEventListener("keydown", onEscape, true);
      window.removeEventListener("resize", place);
      if (element.contains(document.activeElement))
        anchor.focus({ preventScroll: true });
    };
  }, [anchor]);

  function onKeyDown(e) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (role !== "menu" || !step) return;
    e.preventDefault();
    const items = [...panel.current.querySelectorAll(FOCUSABLE)];
    const index = items.indexOf(document.activeElement) + step;
    items[(index + items.length) % items.length]?.focus();
  }
  return (
    <div
      ref={panel}
      popover="manual"
      role={role}
      aria-label={label}
      className={`chat-popover ${className}`}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>
  );
}

/**
 * A button that opens a panel; `children` gets a function to close it. It
 * shows an icon, or `content` where it has more to say.
 */
export function ChatPopoverButton({
  icon = "more",
  content,
  label,
  className,
  panelClass,
  role,
  tabIndex,
  onOpenChange,
  children,
}) {
  const [anchor, setAnchor] = useState(null);
  const open = (next) => {
    setAnchor(next);
    onOpenChange?.(!!next);
  };
  const close = () => open(null);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={label}
        title={label}
        tabIndex={tabIndex}
        aria-haspopup={role || "dialog"}
        aria-expanded={!!anchor}
        onClick={(e) => open(anchor ? null : e.currentTarget)}
      >
        {content || <ChatIcon name={icon} />}
      </button>
      {anchor && (
        <ChatPopover
          anchor={anchor}
          onClose={close}
          label={label}
          role={role}
          className={panelClass}
        >
          {children(close)}
        </ChatPopover>
      )}
    </>
  );
}

/**
 * A menu of `items`: `{ icon, text, hint, run, danger, checked }`. Falsy ones
 * are left out, which keeps conditions at the place where the menu is written.
 */
export function ChatMenu({ items, header, ...button }) {
  return (
    <ChatPopoverButton {...button} role="menu" panelClass="is-menu">
      {(close) => (
        <>
          {header && header(close)}
          {items
            .filter(Boolean)
            .map(({ icon, text, hint, run, danger, checked }) => (
              <button
                key={text}
                type="button"
                role={checked === undefined ? "menuitem" : "menuitemcheckbox"}
                aria-checked={checked}
                className={danger ? "is-danger" : ""}
                onClick={() => {
                  close();
                  run();
                }}
              >
                <ChatIcon name={icon} />
                <span>
                  {text}
                  {hint && <small>{hint}</small>}
                </span>
                {checked && <ChatIcon name="done" />}
              </button>
            ))}
        </>
      )}
    </ChatPopoverButton>
  );
}
