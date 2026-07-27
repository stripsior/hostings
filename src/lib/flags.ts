// ponytail: flat lookup covering countries our scrapers actually report; unmapped
// countries just render without a flag rather than guessing an emoji.
const COUNTRY_FLAGS: Record<string, string> = {
  Poland: "🇵🇱",
  Germany: "🇩🇪",
  Netherlands: "🇳🇱",
  France: "🇫🇷",
  Finland: "🇫🇮",
};

export function flagFor(country?: string | null): string | null {
  if (!country) return null;
  return COUNTRY_FLAGS[country] ?? null;
}
