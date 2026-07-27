"use client";

import { useActionState } from "react";
import { triggerScrape } from "@/lib/adminActions";
import type { ScrapeSummary } from "@/lib/scrape";

export function ScrapeButton() {
  const [summary, action, pending] = useActionState<ScrapeSummary[]>(
    async () => triggerScrape(),
    []
  );

  return (
    <div className="flex flex-col gap-3">
      <form action={action}>
        <button
          disabled={pending}
          className="rounded-md bg-accent px-4 py-2 text-sm text-background font-medium disabled:opacity-50"
        >
          {pending ? "scraping… (can take a minute)" : "run scrape now"}
        </button>
      </form>
      {summary.length > 0 && (
        <div className="flex flex-col gap-1 text-sm">
          {summary.map((s) => (
            <div key={s.provider} className={s.error ? "text-red-400" : "text-muted"}>
              {s.provider}: {s.error ?? `${s.offers} offers`}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
