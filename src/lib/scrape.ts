import { upsertOffer, pruneStaleOffers, getOffers } from "@/lib/db";
import { getBenchmarkScore } from "@/lib/cpuBenchmark";
import { datalixScraper } from "@/scrapers/datalix";
import { skillhostScraper } from "@/scrapers/skillhost";
import { mathostScraper } from "@/scrapers/mathost";
import { ovhScraper } from "@/scrapers/ovh";
import { pshostScraper } from "@/scrapers/pshost";
import { misiuScraper } from "@/scrapers/misiu";
import { vultrScraper } from "@/scrapers/vultr";
import { hostingerScraper } from "@/scrapers/hostinger";
import { seohostScraper } from "@/scrapers/seohost";
import type { Scraper } from "@/scrapers/types";

const scrapers: Scraper[] = [
  datalixScraper,
  skillhostScraper,
  mathostScraper,
  ovhScraper,
  pshostScraper,
  misiuScraper,
  vultrScraper,
  hostingerScraper,
  seohostScraper,
];

export interface ScrapeSummary {
  provider: string;
  offers?: number;
  error?: string;
}

// shared by the CLI script, the admin "run scrape now" button, and the daily cron route
export async function runScrape(): Promise<ScrapeSummary[]> {
  const summary: ScrapeSummary[] = [];

  for (const scraper of scrapers) {
    try {
      const offers = await scraper.scrape();
      // upsert first (updates existing rows in place via ON CONFLICT, preserving id/reviews),
      // then prune only plans that dropped out of this scrape entirely
      for (const offer of offers) await upsertOffer(offer);
      await pruneStaleOffers(scraper.provider, offers.map((o) => ({ category: o.category, name: o.name })));
      summary.push({ provider: scraper.provider, offers: offers.length });
    } catch (err) {
      summary.push({ provider: scraper.provider, error: String(err) });
    }
  }

  const allOffers = await getOffers({});
  const models = [...new Set(allOffers.map((o) => o.cpuModel).filter((m): m is string => !!m))];
  for (const model of models) {
    await getBenchmarkScore(model, "multi");
    await getBenchmarkScore(model, "single");
  }

  return summary;
}
