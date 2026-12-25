"use client";

import { useEffect, useId, useRef } from "react";

/** Accessible native `<dialog>` wrapper with Escape handling and focus restoration. */
export function Dialog({
  title,
  onClose,
  className = "",
  closeLabel = "Đóng",
  children,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const el = dialogRef.current;
    const previous = document.activeElement;
    if (el && !el.open) el.showModal();
    return () => {
      if (el?.open) el.close();
      if (previous && typeof previous.focus === "function") {
        previous.focus();
      }
    };
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className={`chat-dialog ${className}`.trim()}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (!dialogRef.current?.open) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.stopPropagation();
      }}
    >
      <div className="chat-dialog-body">
        <header>
          <h2 id={titleId}>{title}</h2>
          <button
            type="button"
            className="chat-round"
            aria-label={closeLabel}
            onClick={onClose}
          >
            ×
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

/** Accessible confirmation dialog built on the shared native `<dialog>`. */
export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy",
  danger = false,
  busy = false,
  onConfirm,
  onClose,
}) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="confirm-dialog-message">{message}</p>
      <div className="confirm-dialog-actions">
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={onClose}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className={danger ? "danger" : "primary"}
          disabled={busy}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}
