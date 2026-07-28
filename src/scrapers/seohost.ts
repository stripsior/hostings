import * as cheerio from "cheerio";
import type { Offer } from "@/lib/types";
import type { Scraper } from "./types";

const PAGE_URL = "https://seohost.pl/vps";

// server-rendered — plan cards (name, price, feature list) are all in the initial HTML
export const seohostScraper: Scraper = {
  provider: "seohost",
  async scrape() {
    const res = await fetch(PAGE_URL, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) throw new Error(`seohost returned ${res.status}`);
    const $ = cheerio.load(await res.text());

    const offers: Offer[] = [];

    $(".hosting-plans--single-box").each((_, el) => {
      const card = $(el);
      const name = card.find(".hosting-plans--single-box--title").first().text().trim();
      const priceMatch = card.find(".hosting-plans--single-price").text().match(/(\d+(?:\.\d+)?)\s*PLN/);
      const price = priceMatch ? parseFloat(priceMatch[1]) : undefined;
      if (!name || !price) return;

      const features = card.find(".hosting-plans--advantages li").map((_, li) => $(li).text().trim()).get();
      const specText = features.join(" | ");

      const coreMatch = specText.match(/(\d+)\s*vCPU/i);
      const ramMatch = specText.match(/(\d+)\s*GB RAM/i);
      const diskMatch = specText.match(/(\d+)\s*GB DYSK\s*(SSD NVMe|NVMe|SSD|HDD)/i);
      const diskType = diskMatch?.[2].toUpperCase().includes("NVME") ? "NVMe" : diskMatch?.[2].toUpperCase();
      const location = /polskie data center/i.test(specText) ? "Poland" : undefined;

      offers.push({
        provider: "seohost",
        category: "vps",
        name,
        url: PAGE_URL,
        priceMonthly: price,
        currency: "PLN",
        cpuCores: coreMatch ? parseFloat(coreMatch[1]) : undefined,
        ramGb: ramMatch ? parseFloat(ramMatch[1]) : undefined,
        diskGb: diskMatch ? parseFloat(diskMatch[1]) : undefined,
        diskType,
        locations: location ? [location] : undefined,
        specs: { raw: specText },
      });
    });

    return offers;
  },
};
