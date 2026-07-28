import * as cheerio from "cheerio";
import type { Offer } from "@/lib/types";
import type { Scraper } from "./types";
import { parseNetworkSpeedMbps } from "./types";

// all of skillhost's VPS/VDS/dedicated offerings run out of one datacenter (confirmed via
// "Wrocław, Polska" appearing on both the product and dedicated-server pages)
const LOCATIONS = ["Poland"];

// each page's plan grid runs on one uniform CPU, but that model isn't listed per-card — the
// VPS page's own teaser copy claims "Intel Xeon Gold 6152", but the actual deployed hardware
// is AMD EPYC 9004 (Genoa); hardcoded here rather than parsed since it's not in the DOM at all
const PRODUCT_PAGES: { url: string; category: Offer["category"]; cpuModel: string }[] = [
  { url: "https://skillhost.pl/hosting-vps-polska", category: "vps", cpuModel: "AMD EPYC 9004 (Genoa)" },
  { url: "https://skillhost.pl/hosting-premium-vds", category: "vps", cpuModel: "AMD Ryzen 9 7950X3D" },
];

const DEDICATED_PAGES: { url: string; category: Offer["category"] }[] = [
  { url: "https://skillhost.pl/serwery-dedykowane-premium", category: "dedicated" },
  // "business" (named "DELL POWEREDGE BS-1..6") and "gpu" (named "NVIDIA L4"/"RTX3090"/etc)
  // don't list an actual CPU — their .param_name="CPU" row is empty/absent, so cpuModel would
  // just be the chassis/GPU name, not a real CPU. Skip both rather than store bad CPU data.
];

async function fetchHtml(url: string) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
  return res.ok ? cheerio.load(await res.text()) : null;
}

// the full "Wszystkie Pakiety" grid (VPS/VDS), not the 3-card "most popular" teaser —
// pages render a Poland + Europe tab in the same HTML, so scope to one to avoid duplicates
function scrapeProductPage(
  $: cheerio.CheerioAPI,
  page: { url: string; category: Offer["category"]; cpuModel: string }
): Offer[] {
  const offers: Offer[] = [];
  $('[data-tab="poland"] .boxer_product').each((_, el) => {
    const card = $(el);
    const name = card.find(".boxer_product_head h3").first().text().replace(/^Oferta\s*/i, "").trim();
    const priceAttr = card.find("[data-currency-value]").first().attr("data-currency-value");
    const price = priceAttr ? parseFloat(priceAttr) : undefined;
    if (!name || price === undefined) return;

    let cpuCores: number | undefined;
    let ramGb: number | undefined;
    let diskGb: number | undefined;
    let diskType: string | undefined;
    let dedicatedResources = false;
    const specParts: string[] = [];

    card.find(".boxer_product_body .row").each((_, row) => {
      const ps = $(row).find("p");
      const label = ps.eq(0).text().trim();
      const value = ps.eq(1).text().trim();
      specParts.push(`${label}: ${value}`);
      if (/cpu|core/i.test(label)) {
        cpuCores = parseFloat(value.match(/\d+/)?.[0] ?? "") || undefined;
        // "hCPU" (VDS line) = dedicated/guaranteed physical cores; "vCore" (VPS line) = shared
        dedicatedResources = /hcpu/i.test(label);
      } else if (/ram/i.test(label)) ramGb = parseFloat(value.match(/\d+/)?.[0] ?? "") || undefined;
      else if (/dysk|disk/i.test(label)) {
        diskGb = parseFloat(value.match(/\d+/)?.[0] ?? "") || undefined;
        diskType = /nvme/i.test(label + value) ? "NVMe" : /ssd/i.test(label + value) ? "SSD" : undefined;
      }
    });

    offers.push({
      provider: "skillhost",
      category: page.category,
      name,
      url: page.url,
      priceMonthly: price,
      currency: "PLN",
      cpuCores,
      cpuModel: page.cpuModel,
      ramGb,
      diskGb,
      diskType,
      dedicatedResources,
      locations: LOCATIONS,
      specs: { raw: specParts.join(" | ") },
    });
  });
  return offers;
}

function scrapeDedicatedPage(
  $: cheerio.CheerioAPI,
  page: { url: string; category: Offer["category"] }
): Offer[] {
  const offers: Offer[] = [];
  $(".list_item").each((_, el) => {
    const card = $(el);
    const name = card.find('.param_name:contains("Nazwa")').next(".param_data").text().trim();
    const price = card.find(".list_item__param.price [data-currency-value]").first().attr("data-currency-value");
    if (!name || !price) return;

    // the CPU field is "<model><br><N> rdzeni...<br>..." — cheerio's .text() drops the <br>s
    // with no separator, so "Ryzen 7 7700" + "8 rdzeni" ran together into "77008 rdzeni" and
    // parseInt grabbed the wrong (concatenated) number. Swap <br> for a space first.
    const cpuField = card.find('.param_name:contains("CPU")').next(".param_data");
    cpuField.find("br").replaceWith(" ");
    const cpuText = cpuField.text();
    const cpuCores = parseFloat(cpuText.match(/(\d+)\s*rdze/i)?.[1] ?? "") || undefined;
    const ramText = card.find(".param_ram").first().text().trim();
    const ramGb = parseFloat(ramText.match(/\d+/)?.[0] ?? "") || undefined;
    const linkText = card.find('.param_name:contains("Łącze")').next(".param_data").text();
    const networkSpeedMbps = parseNetworkSpeedMbps(linkText);

    offers.push({
      provider: "skillhost",
      category: page.category,
      name,
      url: page.url,
      priceMonthly: parseFloat(price),
      currency: "PLN",
      cpuModel: name, // dedicated plans here are named after the CPU itself
      cpuCores,
      ramGb,
      locations: LOCATIONS,
      networkSpeedMbps,
      specs: { raw: cpuText.replace(/\s+/g, " ").trim() },
    });
  });
  return offers;
}

export const skillhostScraper: Scraper = {
  provider: "skillhost",
  async scrape() {
    const offers: Offer[] = [];
    for (const page of PRODUCT_PAGES) {
      const $ = await fetchHtml(page.url);
      if ($) offers.push(...scrapeProductPage($, page));
    }
    for (const page of DEDICATED_PAGES) {
      const $ = await fetchHtml(page.url);
      if ($) offers.push(...scrapeDedicatedPage($, page));
    }
    return offers;
  },
};
