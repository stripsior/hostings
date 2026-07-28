import type { Offer } from "@/lib/types";
import type { Scraper } from "./types";

const PLANS_URL = "https://api.vultr.com/v2/plans";
const METAL_URL = "https://api.vultr.com/v2/plans-metal";
const REGIONS_URL = "https://api.vultr.com/v2/regions";
const PAGE_URL = "https://www.vultr.com/pricing/";

// fully public, unauthenticated REST API — the same one their own pricing page calls.
// No headless browser needed.
interface VultrPlan {
  id: string;
  vcpu_count: number;
  ram: number; // MB
  disk: number; // GB
  disk_type: string;
  bandwidth: number; // GB
  monthly_cost: number;
  type: "vc2" | "vhf" | "vhp" | "voc" | "vcg";
  locations: string[];
  cpu_vendor: string;
}

interface VultrMetalPlan {
  id: string;
  cpu_count: number;
  cpu_cores: number;
  cpu_manufacturer: string;
  cpu_model: string;
  ram: number; // MB
  disk: number; // GB
  disk_count: number;
  bandwidth: number; // GB
  monthly_cost: number;
  type: string; // disk type, e.g. "SSD"
  locations: string[];
  gpu_brand?: string;
}

interface VultrRegion {
  id: string;
  country: string; // ISO 3166-1 alpha-2
}

// "vcg" (GPU compute) is a different product category, not general-purpose VPS — skipped,
// same reasoning as excluding OVH's bare-metal line from the VPS scraper
const VPS_TYPES = new Set(["vc2", "vhf", "vhp", "voc"]);

const countryName = new Intl.DisplayNames(["en"], { type: "region" });

function normalizeDiskType(raw: string): string {
  const upper = raw.toUpperCase();
  if (upper.includes("NVME")) return "NVMe";
  if (upper.includes("SSD")) return "SSD";
  return raw;
}

export const vultrScraper: Scraper = {
  provider: "vultr",
  async scrape() {
    const [plansRes, metalRes, regionsRes] = await Promise.all([
      fetch(PLANS_URL),
      fetch(METAL_URL),
      fetch(REGIONS_URL),
    ]);
    if (!plansRes.ok) throw new Error(`Vultr plans API returned ${plansRes.status}`);
    if (!metalRes.ok) throw new Error(`Vultr plans-metal API returned ${metalRes.status}`);
    if (!regionsRes.ok) throw new Error(`Vultr regions API returned ${regionsRes.status}`);

    const { plans } = (await plansRes.json()) as { plans: VultrPlan[] };
    const { plans_metal } = (await metalRes.json()) as { plans_metal: VultrMetalPlan[] };
    const { regions } = (await regionsRes.json()) as { regions: VultrRegion[] };

    const regionCountry = new Map(regions.map((r) => [r.id, countryName.of(r.country) ?? r.country]));
    const locationsFor = (codes: string[]) => [...new Set(codes.map((c) => regionCountry.get(c)).filter((c): c is string => !!c))];

    const offers: Offer[] = [];

    for (const plan of plans) {
      if (!VPS_TYPES.has(plan.type) || plan.monthly_cost <= 0) continue;
      offers.push({
        provider: "vultr",
        category: "vps",
        name: plan.id,
        url: PAGE_URL,
        priceMonthly: plan.monthly_cost,
        currency: "USD",
        cpuCores: plan.vcpu_count,
        // API only discloses the vendor, not an exact model — real data, just coarse
        cpuModel: plan.cpu_vendor,
        ramGb: plan.ram / 1024,
        diskGb: plan.disk,
        diskType: normalizeDiskType(plan.disk_type),
        bandwidthTb: plan.bandwidth / 1000,
        // "voc" = Vultr's own "Dedicated Cloud" line, the only tier they brand as guaranteed
        dedicatedResources: plan.type === "voc",
        locations: locationsFor(plan.locations),
        specs: { raw: `${plan.type} ${plan.vcpu_count} vCPU (${plan.cpu_vendor}) / ${plan.ram} MB / ${plan.disk} GB ${plan.disk_type}` },
      });
    }

    for (const plan of plans_metal) {
      // GPU bare-metal is a wildly different product/price bracket ($1000s/mo) than a
      // general-purpose dedicated server — same reasoning as excluding "vcg" above
      if (plan.monthly_cost <= 0 || plan.gpu_brand) continue;
      offers.push({
        provider: "vultr",
        category: "dedicated",
        name: plan.id,
        url: PAGE_URL,
        priceMonthly: plan.monthly_cost,
        currency: "USD",
        cpuCores: plan.cpu_cores,
        cpuModel: `${plan.cpu_manufacturer} ${plan.cpu_model}`,
        ramGb: plan.ram / 1024,
        diskGb: plan.disk * plan.disk_count,
        diskType: normalizeDiskType(plan.type),
        bandwidthTb: plan.bandwidth / 1000,
        locations: locationsFor(plan.locations),
        specs: { raw: `${plan.cpu_count}x ${plan.cpu_manufacturer} ${plan.cpu_model} / ${plan.ram} MB / ${plan.disk_count}x${plan.disk} GB` },
      });
    }

    return offers;
  },
};
