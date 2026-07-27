import { flagFor } from "@/lib/flags";

export function CountryFlag({ country }: { country?: string | null }) {
  if (!country) return null;
  const flag = flagFor(country);
  return (
    <span className="inline-flex items-center gap-1">
      {flag && <span>{flag}</span>}
      {country}
    </span>
  );
}
