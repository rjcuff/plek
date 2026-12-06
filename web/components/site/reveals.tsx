"use client";

import { useEffect } from "react";

/**
 * One observer for the whole page. Every element with data-reveal fades up the
 * first time it scrolls into view. Elements inside a [data-reveal-group] get a
 * 60ms stagger from their parent, so a group arrives as one movement.
 * Mount it on the page that uses data-reveal; it cleans up when the page goes.
 */
export function Reveals() {
  useEffect(() => {
    const items = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
    document.documentElement.classList.add("reveal-ready");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          const group = el.closest("[data-reveal-group]");
          if (group) {
            const index = [...group.querySelectorAll("[data-reveal]")].indexOf(el);
            el.style.setProperty("--delay", `${index * 60}ms`);
          }
          el.dataset.shown = "";
          observer.unobserve(el);
        }
      },
      { rootMargin: "0px 0px -60px 0px" },
    );
    items.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      document.documentElement.classList.remove("reveal-ready");
    };
  }, []);
  return null;
}
