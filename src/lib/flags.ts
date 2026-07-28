// ponytail: flag emoji are just regional-indicator pairs derived from the ISO 3166-1 alpha-2
// code, so we only need to maintain a name->code map (one line per new country our scrapers
// start reporting) instead of hand-picking emoji. Unmapped countries render without a flag.
const COUNTRY_CODES: Record<string, string> = {
  Poland: "PL",
  Germany: "DE",
  Netherlands: "NL",
  France: "FR",
  Finland: "FI",
  Australia: "AU",
  Brazil: "BR",
  Canada: "CA",
  Chile: "CL",
  India: "IN",
  Israel: "IL",
  Italy: "IT",
  Japan: "JP",
  Mexico: "MX",
  Singapore: "SG",
  "South Africa": "ZA",
  "South Korea": "KR",
  Spain: "ES",
  Sweden: "SE",
  "United Kingdom": "GB",
  "United States": "US",
};

function isoToFlag(code: string): string {
  return [...code.toUpperCase()].map((c) => String.fromCodePoint(127397 + c.charCodeAt(0))).join("");
}

export function flagFor(country?: string | null): string | null {
  if (!country) return null;
  const code = COUNTRY_CODES[country];
  return code ? isoToFlag(code) : null;
}
