import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getOfferById, getCachedBenchmark, getMedianBenchmark } from "@/lib/db";
import { valueScore } from "@/lib/score";
import { PROVIDER_META } from "@/lib/providerMeta";
import { formatPrice, SUPPORTED_DISPLAY_CURRENCIES, type DisplayCurrency } from "@/lib/currency";
import { ProviderLogo, ProviderName } from "@/components/ProviderLogo";
import { CpuBadge } from "@/components/CpuBadge";
import { CountryFlag } from "@/components/CountryFlag";
import { Tooltip } from "@/components/Tooltip";
import {
  CpuIcon,
  MemoryIcon,
  DiskIcon,
  ZapIcon,
  ArrowUpDownIcon,
  ShieldIcon,
  MapPinIcon,
  TrendingUpIcon,
  StarIcon,
  ArrowRightIcon,
} from "@/components/Icons";
import { getSession } from "@/lib/admin";
import { getReviewsForOffer, averageRating } from "@/lib/reviews";
import { ReviewForm } from "@/components/ReviewForm";
import { ReviewList } from "@/components/ReviewList";

function SectionCard({
  icon,
  title,
  cols = 3,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  cols?: 2 | 3;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center gap-1.5 text-sm font-medium mb-3">
        <span className="text-accent">{icon}</span>
        {title}
      </div>
      <div className={`grid grid-cols-2 ${cols === 3 ? "sm:grid-cols-3" : ""} gap-2`}>{children}</div>
    </div>
  );
}

function StatTile({
  icon,
  label,
  value,
  tooltip,
  className = "",
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  tooltip?: string;
  className?: string;
}) {
  const tile = (
    <div className={`rounded-lg border border-border bg-background p-3 flex flex-col gap-1 h-full w-full cursor-default ${className}`}>
      <div className="flex items-center gap-1.5 text-muted text-[10px] uppercase tracking-wide shrink-0">
        {icon}
        {label}
      </div>
      <div className="text-sm font-medium truncate">{value}</div>
    </div>
  );
  return tooltip ? (
    <Tooltip text={tooltip} className={`w-full ${className}`}>
      {tile}
    </Tooltip>
  ) : (
    tile
  );
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const offer = await getOfferById(Number(id));
  if (!offer || !(offer.provider in PROVIDER_META)) return {};

  const providerName = PROVIDER_META[offer.provider].displayName;
  const price = offer.priceMonthlyEur != null ? `€${offer.priceMonthlyEur}/mo` : undefined;
  const specs = [
    offer.cpuCores ? `${offer.cpuCores} ${offer.category === "dedicated" ? "cores" : "vCores"}` : null,
    offer.ramGb ? `${offer.ramGb} GB RAM` : null,
    offer.diskGb ? `${offer.diskGb} GB ${offer.diskType ?? "disk"}` : null,
  ].filter(Boolean);
  const description = `${offer.name} from ${providerName}${specs.length ? ` — ${specs.join(", ")}` : ""}${price ? ` for ${price}` : ""}.`;

  return {
    title: `${offer.name} — ${providerName}`,
    description,
    openGraph: { title: `${offer.name} — ${providerName}`, description },
  };
}

export default async function OfferPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ currency?: string }>;
}) {
  const { id } = await params;
  const { currency: currencyParam } = await searchParams;
  const offer = await getOfferById(Number(id));
  if (!offer || !(offer.provider in PROVIDER_META)) notFound();

  const currency: DisplayCurrency = SUPPORTED_DISPLAY_CURRENCIES.includes(currencyParam as DisplayCurrency)
    ? (currencyParam as DisplayCurrency)
    : "EUR";

  const multi = offer.cpuModel ? await getCachedBenchmark(offer.cpuModel, "multi") : undefined;
  const single = offer.cpuModel ? await getCachedBenchmark(offer.cpuModel, "single") : undefined;
  // same median stand-in used for the grid's value score — keeps this page's score consistent
  // with what's shown for the same offer elsewhere, instead of a harsh "no CPU" floor
  const [medianMulti, medianSingle] = await Promise.all([getMedianBenchmark("multi"), getMedianBenchmark("single")]);
  const scoreMulti = valueScore(offer, "multi", multi ?? medianMulti ?? undefined);
  const scoreSingle = valueScore(offer, "single", single ?? medianSingle ?? undefined);

  const session = await getSession();
  const reviews = await getReviewsForOffer(offer.id, session?.user.id);
  const avgRating = averageRating(reviews);
  const verifiedCount = reviews.filter((r) => r.status === "verified").length;

  const networkLabel = offer.networkSpeedMbps
    ? offer.networkSpeedMbps >= 1000
      ? `${offer.networkSpeedMbps / 1000} Gbit`
      : `${offer.networkSpeedMbps} Mbit`
    : "n/a";
  const trafficLabel = offer.unmetered ? "unmetered" : offer.bandwidthTb ? `${offer.bandwidthTb} TB/mo` : "n/a";

  return (
    <main className="max-w-5xl mx-auto p-6 sm:p-10 w-full">
      <a href={`/provider/${offer.provider}`} className="text-sm text-muted underline">
        ← {PROVIDER_META[offer.provider].displayName} offers
      </a>

      <div className="flex items-center gap-2 mt-4 mb-1">
        <ProviderLogo provider={offer.provider} />
        <span className="text-muted text-sm">
          <ProviderName provider={offer.provider} />
        </span>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-3xl font-bold mb-2">{offer.name}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs px-2 py-0.5 rounded-full bg-white/5 border border-border text-muted">
              {offer.category}
            </span>
            {offer.dedicatedResources && (
              <Tooltip text="Guaranteed, non-oversubscribed resources — not shared with other tenants. Still a virtualized slice of a host unless this is a bare-metal dedicated server.">
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-950 text-blue-300 border border-blue-800 cursor-help">
                  dedicated
                </span>
              </Tooltip>
            )}
            {offer.antiDdosTier && (
              <Tooltip
                text={`Editorial rating of the provider's attack protection quality, ${offer.antiDdosTier}/5.${offer.antiDdosNote ? ` ${offer.antiDdosNote}` : ""}`}
              >
                <span className="text-xs px-2 py-0.5 rounded-full bg-purple-950 text-purple-300 border border-purple-800 cursor-help">
                  shielded {offer.antiDdosTier}/5
                </span>
              </Tooltip>
            )}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_300px] gap-6">
        {/* left column — grouped specs */}
        <div className="flex flex-col gap-4 lg:order-1">
          <SectionCard icon={<CpuIcon size={16} />} title="compute">
            <StatTile
              className="col-span-2"
              icon={<CpuIcon size={11} />}
              label="cpu"
              value={
                <span className="flex items-center gap-1.5">
                  <CpuBadge cpuModel={offer.cpuModel} />
                  {offer.cpuModel ?? "not published"}
                </span>
              }
            />
            <StatTile
              icon={<CpuIcon size={11} />}
              label={offer.category === "dedicated" ? "cores" : "vcores"}
              value={offer.cpuCores ?? "?"}
              tooltip={
                offer.category === "dedicated"
                  ? "Physical CPU cores on a bare-metal server — entirely yours, not virtualized"
                  : offer.dedicatedResources
                    ? "Dedicated virtual cores — guaranteed, not oversubscribed, but still a virtualized slice of a physical host, not a full physical core"
                    : "Virtual CPU threads on a shared, oversubscribed host — actual performance can vary under load from other tenants"
              }
            />
            <StatTile
              icon={<ShieldIcon size={11} />}
              label="resource type"
              value={
                offer.category === "dedicated"
                  ? "bare metal"
                  : offer.dedicatedResources
                    ? "dedicated vCPU"
                    : "shared vCPU"
              }
            />
            <StatTile
              icon={<TrendingUpIcon size={11} />}
              label="multi-thread bench"
              value={multi ?? "n/a"}
              tooltip={multi ? "PassMark CPU-Mark (multithread) for this exact CPU model" : "No benchmark on file for this CPU model"}
            />
            <StatTile
              icon={<TrendingUpIcon size={11} />}
              label="single-thread bench"
              value={single ?? "n/a"}
              tooltip={single ? "Geekbench 6 single-core score for this exact CPU model" : "No benchmark on file for this CPU model"}
            />
          </SectionCard>

          <SectionCard icon={<MemoryIcon size={16} />} title="memory & storage" cols={2}>
            <StatTile icon={<MemoryIcon size={11} />} label="ram" value={offer.ramGb ? `${offer.ramGb} GB` : "n/a"} />
            <StatTile
              icon={<DiskIcon size={11} />}
              label="disk"
              value={offer.diskGb ? `${offer.diskGb} GB ${offer.diskType ?? ""}` : "n/a"}
            />
          </SectionCard>

          <SectionCard icon={<ZapIcon size={16} />} title="network & traffic" cols={2}>
            <StatTile icon={<ZapIcon size={11} />} label="network speed" value={networkLabel} />
            <StatTile
              icon={<ArrowUpDownIcon size={11} />}
              label="traffic"
              value={trafficLabel}
              tooltip={
                !offer.unmetered && !offer.bandwidthTb
                  ? "Traffic allowance not published by this provider — could be unmetered, capped, or fair-use; check their site for the actual limit"
                  : undefined
              }
            />
          </SectionCard>

          <SectionCard icon={<MapPinIcon size={16} />} title="protection & location" cols={2}>
            <StatTile
              icon={<ShieldIcon size={11} />}
              label="ddos protection"
              value={offer.antiDdosTier ? `${offer.antiDdosTier}/5` : "n/a"}
              tooltip={offer.antiDdosNote ?? undefined}
            />
            <StatTile
              icon={<MapPinIcon size={11} />}
              label="location"
              value={offer.locations?.length ? <CountryFlag countries={offer.locations} /> : "n/a"}
            />
          </SectionCard>

          <div className="rounded-lg border border-dashed border-border p-5 text-center text-sm text-muted">
            Price history — coming soon
            <div className="text-xs mt-1">This offer will be tracked here once price monitoring ships.</div>
          </div>

          <div>
            <h2 className="font-display text-xl font-bold mb-3">reviews</h2>
            <div className="mb-4">
              <ReviewForm offerId={offer.id} />
            </div>
            <ReviewList reviews={reviews} viewerUserId={session?.user.id} />
          </div>
        </div>

        {/* right column — price + CTA, sticky on desktop */}
        <aside className="lg:order-2 lg:sticky lg:top-6 lg:self-start flex flex-col gap-4">
          <div className="rounded-lg border border-border bg-surface p-5">
            <div className="flex items-baseline gap-1 mb-1">
              <span className="font-display text-3xl font-bold">
                {offer.priceMonthlyEur != null ? formatPrice(offer.priceMonthlyEur, currency) : `${offer.priceMonthly} ${offer.currency}`}
              </span>
              <span className="text-sm text-muted">/mo</span>
            </div>
            {offer.priceMonthlyEur != null && offer.currency !== "EUR" && (
              <div className="text-xs text-muted mb-4">
                ({offer.priceMonthly} {offer.currency})
              </div>
            )}

            <a
              href={offer.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 w-full rounded-md bg-accent px-4 py-2.5 text-sm text-background font-medium hover:opacity-90 transition-opacity mt-3 mb-4"
            >
              View on {PROVIDER_META[offer.provider].displayName}
              <ArrowRightIcon size={14} />
            </a>

            <div className="flex flex-col gap-2 text-sm border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <span className="text-muted flex items-center gap-1.5">
                  <StarIcon size={13} filled className="text-accent" />
                  rating
                </span>
                <span className="font-medium">
                  {avgRating != null ? `${avgRating}/5` : "no reviews yet"}
                  {verifiedCount > 0 && <span className="text-muted font-normal"> ({verifiedCount})</span>}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <Tooltip text="Weighted spec-per-euro score for CPU-bound, multi-threaded workloads — batch jobs, builds, many concurrent processes">
                  <span className="text-muted flex items-center gap-1.5 cursor-help">
                    <TrendingUpIcon size={13} />
                    value (multi)
                  </span>
                </Tooltip>
                <span className="font-medium">{scoreMulti ?? "n/a"}</span>
              </div>
              <div className="flex items-center justify-between">
                <Tooltip text="Weighted spec-per-euro score for latency-sensitive, single-threaded workloads — Minecraft/game servers">
                  <span className="text-muted flex items-center gap-1.5 cursor-help">
                    <TrendingUpIcon size={13} />
                    value (single)
                  </span>
                </Tooltip>
                <span className="font-medium">{scoreSingle ?? "n/a"}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
