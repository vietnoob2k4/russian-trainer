"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Round button of the top bar with a count and a panel below it. `children`
 * gets a function that closes the panel.
 */
export function HeaderPopover({
  icon,
  title,
  label,
  count = 0,
  className = "",
  children,
}) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={root} className={`header-popover ${className}`}>
      <button
        ref={trigger}
        type="button"
        className={`header-popover-trigger${open ? " open" : ""}`}
        aria-label={label}
        title={title}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen(!open)}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d={icon} />
        </svg>
        {count > 0 && (
          <b className="nav-badge" aria-hidden="true">
            {count > 99 ? "99+" : count}
          </b>
        )}
      </button>
      {open && (
        <section
          id={panelId}
          className="header-popover-panel"
          role="dialog"
          aria-label={title}
        >
          {children(() => setOpen(false))}
        </section>
      )}
    </div>
  );
}
