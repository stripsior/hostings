"use client";

import { useEffect } from "react";

// ponytail: native <details> only closes on re-clicking its own summary or navigating
// away — it doesn't close on an outside click. One document-level listener here covers
// every <details> dropdown in the app (filter Dropdowns, the bottom bar's menus).
export function AutoCloseDetails() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      document.querySelectorAll("details[open]").forEach((el) => {
        if (!el.contains(e.target as Node)) el.removeAttribute("open");
      });
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
