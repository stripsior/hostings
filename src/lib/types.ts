export type Category = "vps" | "dedicated";

export type Provider =
  | "datalix"
  | "pshost"
  | "skillhost"
  | "mathost"
  | "ovh"
  | "misiu"
  | "vultr"
  | "hostinger"
  | "seohost";

// ponytail: one flat row covers every category; category-specific extras go in specs (JSON)
export interface Offer {
  provider: Provider;
  category: Category;
  name: string;
  url: string;
  priceMonthly: number; // normalized to monthly, in original currency
  currency: string; // "EUR" | "PLN" | ...
  cpuCores?: number;
  cpuModel?: string; // e.g. "AMD EPYC 7443P", "Intel Xeon E5-2697 v2" — cores alone aren't comparable across generations
  locations?: string[]; // datacenter countries, e.g. ["Germany"] or ["France", "Poland", "Singapore"] — a plan can be orderable in more than one region (e.g. OVH)
  ramGb?: number;
  diskGb?: number;
  diskType?: string; // "SSD" | "NVMe" | "HDD"
  bandwidthTb?: number; // undefined + unmetered=true means unlimited
  unmetered?: boolean;
  networkSpeedMbps?: number; // uplink/port speed, e.g. 1 Gbit -> 1000
  // true = guaranteed/physical cores & RAM (dedicated servers, or a provider's "dedicated
  // resources" VPS tier); false/undefined = shared vCPU, possibly oversubscribed
  dedicatedResources?: boolean;
  specs?: Record<string, string | number | boolean>;
}

export interface OfferRow extends Offer {
  id: number;
  priceMonthlyEur: number | null;
  specsJson: string | null;
  scrapedAt: string;
  // 1-5, not scraped — a manual "staff" call on DDoS protection quality, see ddosRating.ts
  antiDdosTier: number | null;
  antiDdosNote: string | null;
}
