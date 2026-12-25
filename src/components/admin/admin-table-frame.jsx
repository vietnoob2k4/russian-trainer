"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Holds a table that is wider than a phone. There every row turns into a card
 * (styles/phone.css) whose cells are named after their column, so the names
 * are copied from the table's own heading, and empty ones are left out.
 * Also anchors any open `.admin-row-menu` on desktop above scroll clipping.
 */
export function AdminTableFrame({ children }) {
  const frame = useRef(null);

  // After every render: rows come and go, language changes, and menus open.
  useLayoutEffect(() => {
    const root = frame.current;
    if (!root) return undefined;

    const names = [...root.querySelectorAll("thead th")].map((th) =>
      th.textContent.trim(),
    );
    for (const row of root.querySelectorAll("tbody tr")) {
      [...row.cells].forEach((cell, i) => {
        if (cell.colSpan > 1) return;
        cell.dataset.label = names[i] || "";
        cell.toggleAttribute("data-empty", cell.textContent.trim() === "—");
      });
    }

    const menu = root.querySelector(".admin-row-menu");
    if (!menu) return undefined;
    const wrap = menu.closest(".admin-row-menu-wrap");
    if (!wrap) return undefined;

    const placeMenu = () => {
      if (typeof window === "undefined" || window.innerWidth <= 700) {
        menu.style.position = "";
        menu.style.top = "";
        menu.style.left = "";
        menu.style.right = "";
        menu.style.bottom = "";
        return;
      }
      const trigger = wrap.querySelector("button, a") || wrap;
      const triggerRect = trigger.getBoundingClientRect();
      if (!triggerRect.width && !triggerRect.height) return;

      menu.style.position = "fixed";
      menu.style.right = "auto";
      menu.style.bottom = "auto";
      menu.style.top = "0px";
      menu.style.left = "0px";

      const menuRect = menu.getBoundingClientRect();
      const gap = 4;
      const margin = 8;
      const spaceBelow = window.innerHeight - triggerRect.bottom - gap;
      const spaceAbove = triggerRect.top - gap;
      const openUp =
        spaceBelow < menuRect.height + margin && spaceAbove > spaceBelow;

      let targetTop = openUp
        ? triggerRect.top - gap - menuRect.height
        : triggerRect.bottom + gap;
      targetTop = Math.max(
        margin,
        Math.min(targetTop, window.innerHeight - menuRect.height - margin),
      );

      let targetLeft = triggerRect.right - menuRect.width;
      targetLeft = Math.max(
        margin,
        Math.min(targetLeft, window.innerWidth - menuRect.width - margin),
      );

      menu.style.top = `${Math.round(targetTop)}px`;
      menu.style.left = `${Math.round(targetLeft)}px`;

      const actual = menu.getBoundingClientRect();
      const dx = Math.round(targetLeft - actual.left);
      const dy = Math.round(targetTop - actual.top);
      if (dx || dy) {
        menu.style.left = `${Math.round(targetLeft + dx)}px`;
        menu.style.top = `${Math.round(targetTop + dy)}px`;
      }
    };

    placeMenu();
    window.addEventListener("scroll", placeMenu, true);
    window.addEventListener("resize", placeMenu);
    return () => {
      window.removeEventListener("scroll", placeMenu, true);
      window.removeEventListener("resize", placeMenu);
    };
  });

  return (
    <div className="admin-table-scroll" ref={frame}>
      {children}
    </div>
  );
}
