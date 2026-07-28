import type { Offer } from "@/lib/types";
import type { Scraper } from "./types";

const PAGES: { url: string; category: Offer["category"] }[] = [
  { url: "https://mathost.eu/offer/vps/", category: "vps" },
  { url: "https://mathost.eu/offer/vpspremium/", category: "vps" },
];

// mathost is single-datacenter, confirmed via their own marketing copy
// ("Tani serwer VPS w Warszawie" — "Cheap VPS server in Warsaw")
const LOCATIONS = ["Poland"];
// both VPS lines advertise the same flat uplink/disk type on every plan card — neither is in
// the page's embedded JSON (see extractInitialData below), just a fixed constant rendered
// next to every tier, so no per-plan parsing needed for these two
const NETWORK_SPEED_MBPS = 2000; // "2 Gbps burst"
const DISK_TYPE = "NVMe";

interface MathostPlanOffer {
  name: string;
  cpuLimit: number;
  ramLimit: number; // MB
  diskLimit: number; // MB
  price: { currency: string; price: number }[];
  disabled: boolean;
}

interface MathostInitialData {
  name: string;
  cpuModel: string;
  offers: MathostPlanOffer[];
}

// each offer page (/offer/vps/, /offer/vpspremium/, ...) is a Next.js page that embeds its
// full plan list as structured JSON in __NEXT_DATA__ — reading that directly is far more
// robust than parsing the rendered card markup, and needs no headless browser
function extractInitialData(html: string): MathostInitialData | null {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  try {
    return JSON.parse(m[1])?.props?.pageProps?.initialData ?? null;
  } catch {
    return null;
  }
}

export const mathostScraper: Scraper = {
  provider: "mathost",
  async scrape() {
    const offers: Offer[] = [];
    for (const page of PAGES) {
      const res = await fetch(page.url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!res.ok) continue;
      const initialData = extractInitialData(await res.text());
      if (!initialData) continue;

      for (const plan of initialData.offers) {
        if (plan.disabled) continue;
        const price = plan.price.find((p) => p.currency === "PLN")?.price;
        if (price == null) continue;

        const ramGb = plan.ramLimit / 1024;
        const diskGb = plan.diskLimit / 1024;

        offers.push({
          provider: "mathost",
          category: page.category,
          name: `${initialData.name} ${plan.name}`,
          url: page.url,
          priceMonthly: price,
          currency: "PLN",
          cpuCores: plan.cpuLimit,
          cpuModel: initialData.cpuModel,
          ramGb,
          diskGb,
          diskType: DISK_TYPE,
          locations: LOCATIONS,
          networkSpeedMbps: NETWORK_SPEED_MBPS,
          specs: { raw: `${plan.cpuLimit} vCPU (${initialData.cpuModel}) | ${ramGb} GB RAM | ${diskGb} GB ${DISK_TYPE}` },
        });
      }
    }
    return offers;
  },
};
