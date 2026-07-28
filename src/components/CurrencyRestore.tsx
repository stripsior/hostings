"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SUPPORTED_DISPLAY_CURRENCIES, CURRENCY_STORAGE_KEY, type DisplayCurrency } from "@/lib/currency";

// mounted once in the root layout — on a fresh load with no ?currency= in the URL, re-applies
// the last currency picked in BottomBar instead of silently falling back to EUR every reload
export function CurrencyRestore() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.has("currency")) return; // URL already says something explicit — respect it
    const saved = localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (!saved || saved === "EUR" || !(SUPPORTED_DISPLAY_CURRENCIES as readonly string[]).includes(saved)) return;

    const sp = new URLSearchParams(searchParams.toString());
    sp.set("currency", saved as DisplayCurrency);
    router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
  }, [pathname, searchParams, router]);

  return null;
}
