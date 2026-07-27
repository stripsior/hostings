import type { Offer } from "@/lib/types";

export interface Scraper {
  provider: Offer["provider"];
  scrape(): Promise<Offer[]>;
}

export function parseNumber(text: string): number | undefined {
  const m = text.replace(",", ".").match(/[\d.]+/);
  return m ? parseFloat(m[0]) : undefined;
}

// finds the spec line naming the actual CPU (e.g. "Intel Xeon E5-2697 v2"),
// as opposed to the "N vCores" line — core count alone isn't comparable across generations
export function extractCpuModel(specs: string[]): string | undefined {
  const line = specs.find(
    (s) => /intel|amd|ryzen|epyc|xeon/i.test(s) && !/cores?/i.test(s)
  );
  return line?.replace(/^procesor\s*/i, "").replace(/®|™/g, "").trim();
}

// parses a network/uplink speed mention into Mbps, from a single text blob or spec array —
// covers "1 Gbit Uplink", "500 Mbps public bandwidth", "Łącze 2 Gbps burst",
// "1 TB@100Mbps", "500Mb/s burst", "1Gb/s burst"
export function parseNetworkSpeedMbps(text: string): number | undefined {
  const m = text.match(/(\d+(?:\.\d+)?)\s*(Gbit|Gbps|Gb\/s|Mbit|Mbps|Mb\/s)/i);
  if (!m) return undefined;
  const value = parseFloat(m[1]);
  return /^g/i.test(m[2]) ? value * 1000 : value;
}
