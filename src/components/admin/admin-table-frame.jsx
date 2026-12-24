"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Holds a table that is wider than a phone. There every row turns into a card
 * (styles/phone.css) whose cells are named after their column, so the names
 * are copied from the table's own heading, and empty ones are left out.
 */
export function AdminTableFrame({ children }) {
  const frame = useRef(null);
  // After every render: rows come and go, and the language can change.
  useLayoutEffect(() => {
    const names = [...frame.current.querySelectorAll("thead th")].map((th) =>
      th.textContent.trim(),
    );
    for (const row of frame.current.querySelectorAll("tbody tr"))
      [...row.cells].forEach((cell, i) => {
        if (cell.colSpan > 1) return;
        cell.dataset.label = names[i] || "";
        cell.toggleAttribute("data-empty", cell.textContent.trim() === "—");
      });
  });
  return (
    <div className="admin-table-scroll" ref={frame}>
      {children}
    </div>
  );
}
