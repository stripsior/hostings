import type { Offer } from "@/lib/types";
import type { Scraper } from "./types";

const API_URL = "https://api.ovh.com/1.0/order/catalog/public/vps?ovhSubsidiary=FR";
const PAGE_URL = "https://www.ovhcloud.com/en/vps/";

// OVH's public order-catalog API (no auth) — same data their site's pricing widget calls,
// used directly instead of headless-rendering the marketing page (works fine on serverless).
// Only the current-gen "Value/Essential/Comfort/Elite" VPS lines are included: their
// invoiceName self-describes specs as "VPS <Line> <vCPU>-<RAM>-<Disk>". The older numbered
// lines (e.g. "VPS-2 2027") don't carry parseable specs anywhere in the catalog — same reason
// bare-metal dedicated servers are skipped below, we don't guess specs we can't source.
const SPEC_LINES = new Set(["Value", "Essential", "Comfort", "Elite"]);

interface OvhPricing {
  capacities: string[];
  commitment: number;
  intervalUnit: string;
  interval: number;
  mode: string;
  price: number;
}

interface OvhPlan {
  planCode: string;
  invoiceName: string;
  blobs: { commercial?: { line?: string } } | null;
  pricings: OvhPricing[];
}

function monthlyPrice(pricings: OvhPricing[]): number | undefined {
  const p = pricings.find(
    (p) =>
      p.capacities.includes("renew") &&
      p.commitment === 0 &&
      p.mode === "default" &&
      p.intervalUnit === "month" &&
      p.interval === 1
  );
  return p ? p.price / 1e8 : undefined;
}

export const ovhScraper: Scraper = {
  provider: "ovh",
  async scrape() {
    const res = await fetch(API_URL);
    if (!res.ok) throw new Error(`OVH catalog API returned ${res.status}`);
    const catalog = (await res.json()) as { plans: OvhPlan[] };

    const offers: Offer[] = [];
    for (const plan of catalog.plans) {
      const line = plan.blobs?.commercial?.line;
      if (!line || !SPEC_LINES.has(line)) continue;

      const specMatch = plan.invoiceName.match(/(\d+)-(\d+)-(\d+)/);
      const price = monthlyPrice(plan.pricings);
      if (!specMatch || price == null) continue;

      offers.push({
        provider: "ovh",
        category: "vps",
        name: plan.invoiceName,
        url: PAGE_URL,
        priceMonthly: price,
        currency: "EUR",
        cpuCores: parseFloat(specMatch[1]),
        ramGb: parseFloat(specMatch[2]),
        diskGb: parseFloat(specMatch[3]),
        specs: { raw: plan.invoiceName },
      });
    }
    return offers;
  },
};
