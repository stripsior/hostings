import * as cheerio from "cheerio";
import type { Offer } from "@/lib/types";
import type { Scraper } from "./types";
import { parseNetworkSpeedMbps } from "./types";

// each product page is one datacenter/CPU line — location and CPU model are stated once in
// the page intro ("Budget VPS servers located in Amsterdam", "Powered by Intel Xeon D-1531"),
// not per-card, so they're hardcoded per page here rather than parsed
const PAGES: { url: string; category: Offer["category"]; location: string; cpuModel: string }[] = [
  {
    url: "https://b.misiu.space/products/eco-vps-nl",
    category: "vps",
    location: "Netherlands",
    cpuModel: "Intel Xeon D-1531",
  },
];

export const misiuScraper: Scraper = {
  provider: "misiu",
  async scrape() {
    const offers: Offer[] = [];
    for (const page of PAGES) {
      const res = await fetch(page.url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!res.ok) continue;
      const $ = cheerio.load(await res.text());

      $("h2.text-xl.font-bold").each((_, el) => {
        const name = $(el).text().trim();
        const card = $(el).closest(".flex.flex-col.bg-background-secondary");
        const priceText = card.find("h3.text-lg.font-semibold").first().text().trim();
        const price = parseFloat(priceText.replace(/[^\d.]/g, ""));
        if (!name || !price) return;

        const specText = (card.find("article.prose p").first().html() ?? "")
          .split(/<br\s*\/?>/i)
          .map((s) => s.replace(/<[^>]+>/g, "").trim())
          .filter(Boolean)
          .join(" | ");

        const cpuMatch = specText.match(/(\d+)\s*vCPU/i);
        const ramMatch = specText.match(/(\d+)\s*GB\s*RAM/i);
        const diskMatch = specText.match(/(\d+)\s*GB\s*(SSD|NVMe|HDD)/i);
        const trafficMatch = specText.match(/(\d+)\s*TB@/i);

        offers.push({
          provider: "misiu",
          category: page.category,
          name,
          url: page.url,
          priceMonthly: price,
          currency: priceText.includes("$") ? "USD" : priceText.includes("€") ? "EUR" : "USD",
          cpuCores: cpuMatch ? parseFloat(cpuMatch[1]) : undefined,
          cpuModel: page.cpuModel,
          ramGb: ramMatch ? parseFloat(ramMatch[1]) : undefined,
          diskGb: diskMatch ? parseFloat(diskMatch[1]) : undefined,
          diskType: diskMatch ? diskMatch[2].toUpperCase() : undefined,
          bandwidthTb: trafficMatch ? parseFloat(trafficMatch[1]) : undefined,
          locations: [page.location],
          networkSpeedMbps: parseNetworkSpeedMbps(specText),
          specs: { raw: specText },
        });
      });
    }
    return offers;
  },
};
