import * as cheerio from "cheerio";
import type { Offer } from "@/lib/types";
import type { Scraper } from "./types";

const PAGE_URL = "https://www.hostinger.com/pl/hosting-vps";

// the pl-locale VPS page is server-rendered (Nuxt SSR) — desktop + mobile carousels both
// render the same cards, deduped below by plan name (first occurrence wins)
export const hostingerScraper: Scraper = {
  provider: "hostinger",
  async scrape() {
    const res = await fetch(PAGE_URL, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) throw new Error(`hostinger returned ${res.status}`);
    const $ = cheerio.load(await res.text());

    const offers: Offer[] = [];
    const seen = new Set<string>();

    $(".h-pricing-card").each((_, el) => {
      const card = $(el);
      const name = card.find(".h-pricing-card__title").first().text().trim();
      if (!name || seen.has(name)) return;
      seen.add(name);

      // the "current price" is a promotional first-term discount; the renewal price is the
      // real steady-state monthly rate, more honest for comparison than a signup teaser
      const renewalText = card.find(".h-pricing-card__renewal-price").first().text();
      const priceMatch = renewalText.match(/(\d+),(\d+)\s*zł/);
      const price = priceMatch ? parseFloat(`${priceMatch[1]}.${priceMatch[2]}`) : undefined;
      if (!price) return;

      const specText = card.find(".h-pricing-card__features").first().text().replace(/\s+/g, " ").trim();
      const coreMatch = specText.match(/(\d+)-rdzeniowy vCPU/);
      const ramMatch = specText.match(/(\d+)\s*GB pamięci RAM/);
      const diskMatch = specText.match(/(\d+)\s*GB przestrzeni na dysku (NVMe|SSD)/i);
      const trafficMatch = specText.match(/(\d+)\s*TB przepustowości/);

      offers.push({
        provider: "hostinger",
        category: "vps",
        name,
        url: PAGE_URL,
        priceMonthly: price,
        currency: "PLN",
        cpuCores: coreMatch ? parseFloat(coreMatch[1]) : undefined,
        ramGb: ramMatch ? parseFloat(ramMatch[1]) : undefined,
        diskGb: diskMatch ? parseFloat(diskMatch[1]) : undefined,
        diskType: diskMatch ? diskMatch[2].toUpperCase() : undefined,
        bandwidthTb: trafficMatch ? parseFloat(trafficMatch[1]) : undefined,
        specs: { raw: specText },
      });
    });

    return offers;
  },
};
