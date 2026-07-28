import * as cheerio from "cheerio";
import type { Offer } from "@/lib/types";
import type { Scraper } from "./types";
import { parseNetworkSpeedMbps } from "./types";

const API_URL = "https://pshost.pl/api/offer";
const VPS_URL = "https://pshost.pl/offers/vps";
const DEDICATED_URL = "https://pshost.pl/offers/dedicated";

// their Next.js frontend fetches this same endpoint client-side to render the VPS offers
// page — hitting it directly means no headless browser needed (works fine on serverless)
interface PsHostPacket {
  id: string;
  displayName: string;
  availability: "ok" | "low" | "none";
  features: string[];
  price: number;
}

interface PsHostCategory {
  id: string;
  packets: PsHostPacket[];
}

function parseVpsPacket(p: PsHostPacket): Offer {
  const specText = p.features.join(" | ");
  const cpuFeature = p.features.find((f) => /vCPU/i.test(f));
  const cpuCores = cpuFeature ? parseFloat(cpuFeature.match(/\d+/)?.[0] ?? "") : undefined;
  const cpuModel = cpuFeature ? cpuFeature.replace(/^\d+\s*vCPU\s*/i, "").trim() || undefined : undefined;
  const ramMatch = specText.match(/(\d+)\s*GB\s*RAM/i);
  const diskMatch = specText.match(/(\d+)\s*GB\s*(SSD|NVMe|HDD)/i);
  const location = p.features.some((f) => /polska lokalizacja/i.test(f)) ? "Poland" : undefined;

  return {
    provider: "pshost",
    category: "vps",
    name: p.displayName,
    url: VPS_URL,
    priceMonthly: p.price,
    currency: "PLN",
    cpuCores,
    cpuModel,
    ramGb: ramMatch ? parseFloat(ramMatch[1]) : undefined,
    diskGb: diskMatch ? parseFloat(diskMatch[1]) : undefined,
    diskType: diskMatch ? diskMatch[2].toUpperCase() : undefined,
    locations: location ? [location] : undefined,
    networkSpeedMbps: parseNetworkSpeedMbps(specText),
    specs: { raw: specText },
  };
}

async function scrapeVps(): Promise<Offer[]> {
  const res = await fetch(API_URL);
  if (!res.ok) throw new Error(`pshost API returned ${res.status}`);
  const categories = (await res.json()) as PsHostCategory[];

  return categories
    .filter((c) => c.id === "vps-ram" || c.id === "vps-game")
    .flatMap((c) => c.packets)
    .filter((p) => p.availability !== "none")
    .map(parseVpsPacket);
}

// "2x256GB NVMe" / "2x1TB NVMe" -> total capacity across both drives
function parseDiskCapacity(text?: string): { diskGb?: number; diskType?: string } {
  const m = text?.match(/(\d+)\s*[x×]\s*(\d+)\s*(GB|TB)\s*(NVMe|SSD|HDD)?/i);
  if (!m) return {};
  const count = parseInt(m[1], 10);
  const size = parseFloat(m[2]) * (/TB/i.test(m[3]) ? 1000 : 1);
  return { diskGb: count * size, diskType: m[4]?.toUpperCase() };
}

// unlike the VPS page, /offers/dedicated is server-rendered — real HTML, no API/browser needed
async function scrapeDedicated(): Promise<Offer[]> {
  const res = await fetch(DEDICATED_URL);
  if (!res.ok) throw new Error(`pshost dedicated page returned ${res.status}`);
  const $ = cheerio.load(await res.text());
  const offers: Offer[] = [];

  $(".group.relative.overflow-hidden.rounded-lg.border").each((_, el) => {
    const card = $(el);
    if (/Niedostępny/.test(card.text())) return; // out of stock

    const name = card.find("h3").clone().children().remove().end().text().trim();
    const priceMatch = card.find(".text-3xl.font-bold.text-primary").text().match(/(\d+),(\d+)/);
    const price = priceMatch ? parseFloat(`${priceMatch[1]}.${priceMatch[2]}`) : undefined;
    if (!name || !price) return;

    const specs: Record<string, string> = {};
    card.find("p.text-xs.text-muted-foreground").each((_, labelEl) => {
      const label = $(labelEl).text().trim();
      const value = $(labelEl).next("p").text().trim();
      if (label) specs[label] = value;
    });

    const coreMatch = specs["Taktowanie"]?.match(/(\d+)c\/(\d+)t/i);
    const ramMatch = specs["Pamięć RAM"]?.match(/(\d+)\s*GB/i);
    const { diskGb, diskType } = parseDiskCapacity(specs["Dyski"]);

    offers.push({
      provider: "pshost",
      category: "dedicated",
      name,
      url: DEDICATED_URL,
      priceMonthly: price,
      currency: "PLN",
      cpuModel: specs["Procesor"],
      cpuCores: coreMatch ? parseFloat(coreMatch[1]) : undefined,
      dedicatedResources: true,
      ramGb: ramMatch ? parseFloat(ramMatch[1]) : undefined,
      diskGb,
      diskType,
      locations: ["Poland"], // pshost only has one (Polish) datacenter across their whole lineup
      networkSpeedMbps: parseNetworkSpeedMbps(specs["Łącze"] ?? ""),
      specs: { raw: Object.entries(specs).map(([k, v]) => `${k}: ${v}`).join(" | ") },
    });
  });

  return offers;
}

export const pshostScraper: Scraper = {
  provider: "pshost",
  async scrape() {
    const [vps, dedicated] = await Promise.all([scrapeVps(), scrapeDedicated()]);
    return [...vps, ...dedicated];
  },
};
