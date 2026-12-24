"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const ATTRIBUTE = "data-scrolling-down";

/**
 * Marks the page while it is scrolled down. On a phone the round buttons step
 * aside then (styles/phone.css) and come back on the way up or at the end.
 */
export function ScrollDirection() {
  const pathname = usePathname();
  useEffect(() => {
    const root = document.documentElement;
    let last = window.scrollY;
    function onScroll() {
      const now = Math.max(window.scrollY, 0);
      const atEnd = now + window.innerHeight >= root.scrollHeight - 24;
      if (Math.abs(now - last) < 10 && !atEnd) return;
      root.toggleAttribute(ATTRIBUTE, now > last && now > 60 && !atEnd);
      last = now;
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      root.removeAttribute(ATTRIBUTE);
    };
  }, [pathname]);
  return null;
}
