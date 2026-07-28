import { flagFor } from "@/lib/flags";
import { Tooltip } from "./Tooltip";

export function CountryFlag({ countries }: { countries?: string[] | null }) {
  if (!countries || countries.length === 0) return null;

  if (countries.length === 1) {
    const flag = flagFor(countries[0]);
    return (
      <span className="inline-flex items-center gap-1">
        {flag && <span>{flag}</span>}
        {countries[0]}
      </span>
    );
  }

  const [first, ...rest] = countries;
  const firstFlag = flagFor(first);
  return (
    <Tooltip text={`Available in: ${countries.join(", ")}`}>
      <span className="inline-flex items-center gap-1 cursor-help">
        {firstFlag && <span>{firstFlag}</span>}
        {first} <span className="text-muted">+{rest.length}</span>
      </span>
    </Tooltip>
  );
}
