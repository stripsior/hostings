import { ProviderLogo, ProviderName } from "./ProviderLogo";
import { CpuBadge } from "./CpuBadge";
import { CountryFlag } from "./CountryFlag";
import { Tooltip } from "./Tooltip";
import { StarIcon } from "./Icons";
import { formatPrice, type DisplayCurrency } from "@/lib/currency";
import type { OfferRow } from "@/lib/types";

export function OfferCard({
  offer,
  score,
  multi,
  single,
  avgRating,
  reviewCount,
  bestValueRank,
  currency = "EUR",
}: {
  offer: OfferRow;
  score: number | null;
  multi?: number | null;
  single?: number | null;
  avgRating?: number | null;
  reviewCount?: number;
  bestValueRank?: number;
  currency?: DisplayCurrency;
}) {
  return (
    <div className="relative h-full rounded-lg border border-border bg-surface p-4 flex flex-col gap-3 hover:border-accent/60 transition-colors">
      <div className="absolute top-3 right-3">
        <CpuBadge cpuModel={offer.cpuModel} />
      </div>

      <div className="flex items-start justify-between gap-2 pr-6">
        <a href={`/provider/${offer.provider}`} className="flex items-center gap-2 min-w-0">
          <ProviderLogo provider={offer.provider} />
          <span className="text-sm text-muted truncate">
            <ProviderName provider={offer.provider} />
          </span>
        </a>
      </div>

      {bestValueRank && (
        <span className="self-start text-[10px] px-1.5 py-0.5 rounded bg-accent/10 text-accent border border-accent/30">
          #{bestValueRank} best value
        </span>
      )}

      <a href={`/offer/${offer.id}`} className="block">
        <div className="font-medium leading-snug">{offer.name}</div>
        <div className="text-xs text-muted">{offer.category}</div>
      </a>

      <div className="flex items-baseline gap-1">
        <span className="font-display text-2xl font-bold">
          {offer.priceMonthlyEur != null ? formatPrice(offer.priceMonthlyEur, currency) : `${offer.priceMonthly} ${offer.currency}`}
        </span>
        <span className="text-xs text-muted">/mo</span>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs text-muted">
        <div className="flex items-center gap-1 flex-wrap">
          <Tooltip
            text={
              offer.category === "dedicated"
                ? "Physical CPU cores on a bare-metal server — entirely yours, not virtualized"
                : offer.dedicatedResources
                  ? "Dedicated virtual cores — guaranteed, not oversubscribed, but still a virtualized slice of a physical host (e.g. \"dedicated vCPU\"/hCPU), not a full physical core"
                  : "Virtual CPU threads on a shared, oversubscribed host — actual performance can vary under load from other tenants"
            }
          >
            <span className="cursor-help">
              {offer.cpuCores ?? "?"} {offer.category === "dedicated" ? "cores" : "vCores"}
            </span>
          </Tooltip>
          {offer.dedicatedResources && (
            <Tooltip text="Guaranteed, non-oversubscribed resources — not shared with other tenants. Still a virtualized slice of a host unless this is a bare-metal dedicated server.">
              <span className="text-[10px] px-1 py-0.5 rounded bg-blue-950 text-blue-300 border border-blue-800 cursor-help">
                dedicated
              </span>
            </Tooltip>
          )}
        </div>
        <div>
          {offer.ramGb ? (
            `${offer.ramGb} GB RAM`
          ) : (
            <Tooltip text="RAM not published by this provider">
              <span className="cursor-help">RAM n/a</span>
            </Tooltip>
          )}
        </div>
        <div>
          {offer.diskGb ? (
            `${offer.diskGb} GB ${offer.diskType ?? "disk"}`
          ) : (
            <Tooltip text="Disk size not published by this provider">
              <span className="cursor-help">disk n/a</span>
            </Tooltip>
          )}
        </div>
        <div className="flex items-center">
          {offer.unmetered ? (
            "unmetered"
          ) : offer.bandwidthTb ? (
            `${offer.bandwidthTb} TB`
          ) : (
            <Tooltip text="Traffic allowance not published by this provider — could be unmetered, capped, or fair-use; check their site for the actual limit">
              <span className="cursor-help">traffic n/a</span>
            </Tooltip>
          )}
          {offer.antiDdosTier && (
            <Tooltip
              text={`Editorial rating of the provider's attack protection quality, ${offer.antiDdosTier}/5.${offer.antiDdosNote ? ` ${offer.antiDdosNote}` : ""}`}
            >
              <span className="ml-1 text-[10px] px-1 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800 cursor-help">
                shielded {offer.antiDdosTier}/5
              </span>
            </Tooltip>
          )}
        </div>
      </div>

      {(offer.cpuModel || multi || single) && (
        <div className="text-[11px] text-muted truncate">
          {offer.cpuModel}
          {multi ? ` · multi ${multi}` : ""}
          {single ? ` · single ${single}` : ""}
        </div>
      )}

      <div className="mt-auto flex items-center justify-between text-xs pt-3 border-t border-border">
        <CountryFlag countries={offer.locations} />
        <div className="flex items-center gap-3">
          {avgRating != null && (
            <Tooltip text={`Average of ${reviewCount} verified user review${reviewCount === 1 ? "" : "s"}`}>
              <span className="flex items-center gap-0.5 text-muted cursor-help">
                <StarIcon size={12} filled className="text-accent" />
                <span className="text-foreground font-medium">{avgRating}</span>
              </span>
            </Tooltip>
          )}
          {score != null && (
            <span className="text-muted">
              score <span className="text-foreground font-medium">{score}</span>
            </span>
          )}
          <a href={offer.url} target="_blank" rel="noopener noreferrer" className="text-accent underline">
            view →
          </a>
        </div>
      </div>
    </div>
  );
}
