import { runScrape } from "@/lib/scrape";

const summary = await runScrape();
for (const s of summary) {
  console.log(s.error ? `[${s.provider}] failed: ${s.error}` : `[${s.provider}] stored ${s.offers} offers`);
}
