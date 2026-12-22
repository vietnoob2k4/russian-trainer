"use client";

import { useEffect, useRef, useState } from "react";

const rows = ["йцукенгшщзхъ", "фывапролджэ", "ячсмитьбюё"];
const editable = (element) =>
  (element instanceof HTMLTextAreaElement ||
    (element instanceof HTMLInputElement &&
      ["text", "search", "url"].includes(element.type))) &&
  !element.disabled &&
  !element.readOnly;

export function CyrillicKeyboard() {
  const [open, setOpen] = useState(false);
  const [upper, setUpper] = useState(false);
  const [hasTarget, setHasTarget] = useState(false);
  const target = useRef(null);
  const selection = useRef([0, 0]);
  const panel = useRef(null);
  useEffect(() => {
    const remember = () => {
      const element = document.activeElement;
      if (editable(element)) {
        target.current = element;
        selection.current = [
          element.selectionStart ?? element.value.length,
          element.selectionEnd ?? element.value.length,
        ];
        setHasTarget(true);
      } else if (
        !panel.current?.contains(element) &&
        !element?.closest(".keyboard-toggle")
      ) {
        target.current = null;
        setHasTarget(false);
      }
    };
    document.addEventListener("focusin", remember);
    document.addEventListener("selectionchange", remember);
    return () => {
      document.removeEventListener("focusin", remember);
      document.removeEventListener("selectionchange", remember);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const oldPadding = document.body.style.paddingBottom;
    document.body.style.paddingBottom = "330px";
    target.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    const escape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        if (target.current?.isConnected) target.current.focus();
      }
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.body.style.paddingBottom = oldPadding;
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  function type(value) {
    const element = target.current;
    if (!element?.isConnected || !editable(element)) {
      target.current = null;
      setHasTarget(false);
      return;
    }
    let [start, end] = selection.current;
    start = Math.min(start, element.value.length);
    end = Math.min(end, element.value.length);
    if (value === "Backspace") {
      if (start === end && start > 0)
        start -= Array.from(element.value.slice(0, start)).at(-1).length;
      value = "";
    }
    if (value === "\n" && element instanceof HTMLInputElement) return;
    const next =
      element.value.slice(0, start) + value + element.value.slice(end);
    if (element.maxLength >= 0 && next.length > element.maxLength) return;
    // Use the native setter so React sees the change in controlled fields too.
    const prototype =
      element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, "value").set.call(element, next);
    element.dispatchEvent(new Event("input", { bubbles: true }));
    const caret = start + value.length;
    element.focus({ preventScroll: true });
    element.setSelectionRange(caret, caret);
    selection.current = [caret, caret];
  }
  function key(label, value = label, className = "") {
    return (
      <button
        type="button"
        className={`cyrillic-key ${className}`}
        key={label}
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => type(value)}
      >
        {label}
      </button>
    );
  }
  return (
    <>
      {open && (
        <section
          className="cyrillic-keyboard"
          id="cyrillic-keyboard"
          aria-label="Bàn phím tiếng Nga"
          ref={panel}
        >
          <div className="keyboard-heading">
            <strong>Бб · Bàn phím tiếng Nga</strong>
            <button
              type="button"
              className="secondary"
              aria-label="Đóng bàn phím"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </div>
          <p className="tiny" role="status">
            {hasTarget
              ? "Nhập vào ô đang chọn · Esc để đóng"
              : "Chọn một ô trả lời để nhập tiếng Nga."}
          </p>
          <div lang="ru">
            {rows.map((row) => (
              <div className="keyboard-row" key={row}>
                {Array.from(row).map((letter) =>
                  key(upper ? letter.toUpperCase() : letter),
                )}
              </div>
            ))}
            <div className="keyboard-row">
              <button
                type="button"
                className="cyrillic-key keyboard-wide"
                aria-label="Chữ hoa"
                aria-pressed={upper}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => setUpper((v) => !v)}
              >
                ⇧
              </button>
              {key(",")}
              {key(".")}
              {key("?")}
              {key("Dấu cách", " ", "keyboard-space")}
              {key("↵", "\n", "keyboard-wide")}
              <button
                type="button"
                className="cyrillic-key keyboard-wide"
                aria-label="Xóa ký tự trước"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => type("Backspace")}
              >
                ⌫
              </button>
            </div>
          </div>
        </section>
      )}
      <button
        type="button"
        className="keyboard-toggle"
        aria-label={open ? "Ẩn bàn phím Cyrillic" : "Mở bàn phím Cyrillic"}
        title="Bàn phím tiếng Nga"
        aria-expanded={open}
        aria-controls="cyrillic-keyboard"
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">⌨</span>
        <small>РУ</small>
      </button>
    </>
  );
}
