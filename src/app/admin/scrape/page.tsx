import { ScrapeButton } from "@/components/ScrapeButton";

export default function AdminScrapePage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-bold">scrape</h1>
      <div className="rounded-lg border border-border bg-surface p-4 flex flex-col gap-4">
        <p className="text-sm text-muted">
          Runs every provider scraper and refreshes CPU benchmark scores. Also runs automatically
          once a day (03:00 UTC) via <code className="bg-background border border-border px-1 rounded">/api/cron/scrape</code>.
        </p>
        <ScrapeButton />
      </div>
    </div>
  );
}
