import * as cheerio from "cheerio";
import type { Offer } from "@/lib/types";
import type { Scraper } from "./types";
import { parseNumber, extractCpuModel, parseNetworkSpeedMbps } from "./types";

const PAGES: { url: string; category: Offer["category"] }[] = [
  { url: "https://datalix.eu/rent-epyc-kvm-server", category: "vps" },
  { url: "https://datalix.eu/rent-xeon-kvm-server", category: "vps" },
  { url: "https://datalix.eu/rent-ryzen-kvm-server", category: "vps" },
  { url: "https://datalix.eu/rent-intel-dedicated-server", category: "dedicated" },
  { url: "https://datalix.eu/rent-amd-ryzen-dedicated-server", category: "dedicated" },
];

export const datalixScraper: Scraper = {
  provider: "datalix",
  async scrape() {
    const offers: Offer[] = [];
    for (const page of PAGES) {
      const res = await fetch(page.url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!res.ok) continue;
      const $ = cheerio.load(await res.text());

      $(".dx-card").each((_, el) => {
        const card = $(el);
        const name = card.find("h3").first().text().trim();
        const priceText = card.find(".dx-price").first().text();
        const price = parseNumber(priceText);
        if (!name || price === undefined) return;

        const specs = card
          .find("li span")
          .map((_, s) => $(s).text().trim())
          .get()
          .filter(Boolean);

        const specText = specs.join(" | ");
        // core count line varies per page: "2 Epyc vCores", "8 Xeon Gold vCores", "10 Cores (20 Threads)"
        const cpuLine = specs.find((s) => /cores?/i.test(s));
        const cpuCores = cpuLine ? parseFloat(cpuLine.match(/\d+/)?.[0] ?? "") : undefined;
        const ramMatch = specText.match(/(\d+)\s*GB\s*(?:DDR\d\s*)?(?:ECC\s*)?Memory/i);
        const diskMatch = specText.match(/(\d+)\s*(GB|TB)\b[^|]*?(NVMe|SSD)/i);
        const diskGb = diskMatch
          ? parseFloat(diskMatch[1]) * (diskMatch[2].toUpperCase() === "TB" ? 1024 : 1)
          : undefined;
        const trafficMatch = specText.match(/(\d+)\s*TB\s*Traffic/i);
        // dedicated-server plans are named after the CPU itself (e.g. "Intel Xeon 2630v4")
        const cpuModel = extractCpuModel(specs) ?? (page.category === "dedicated" ? name : undefined);
        // spec line shaped like "Germany, Frankfurt am Main" — country only
        const location = specs.find((s) => /^[A-Z][a-z]+,\s/.test(s))?.split(",")[0];
        const networkSpeedMbps = parseNetworkSpeedMbps(specText);

        offers.push({
          provider: "datalix",
          category: page.category,
          name,
          url: page.url,
          priceMonthly: price,
          currency: "EUR",
          cpuCores: Number.isFinite(cpuCores) ? cpuCores : undefined,
          cpuModel,
          ramGb: ramMatch ? parseFloat(ramMatch[1]) : undefined,
          diskGb,
          diskType: diskMatch ? diskMatch[3].toUpperCase() : undefined,
          bandwidthTb: trafficMatch ? parseFloat(trafficMatch[1]) : undefined,
          locations: location ? [location] : undefined,
          networkSpeedMbps,
          specs: { raw: specText },
        });
      });
    }
    return offers;
  },
};
