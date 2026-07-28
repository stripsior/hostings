import { getOfferFeed, getCachedLocations, PAGE_SIZE, type SortKey } from "@/lib/offersFeed";
import { PROVIDER_META } from "@/lib/providerMeta";
import { flagFor } from "@/lib/flags";
import { formatPrice, SUPPORTED_DISPLAY_CURRENCIES, type DisplayCurrency } from "@/lib/currency";
import { InfiniteOfferGrid } from "@/components/InfiniteOfferGrid";
import { Segmented } from "@/components/Segmented";
import { Dropdown } from "@/components/Dropdown";
import { MultiSelectDropdown } from "@/components/MultiSelectDropdown";
import { ProviderLogo } from "@/components/ProviderLogo";
import { CpuLogo } from "@/components/CpuLogo";
import { TagIcon, TrendingUpIcon, StarIcon, CpuIcon, LayersIcon, ServerIcon, MapPinIcon, InfoIcon } from "@/components/Icons";
import type { Category, Provider } from "@/lib/types";
import type { BenchmarkMetric } from "@/lib/db";
import type { CpuBrand } from "@/lib/cpuBrand";

const CATEGORIES: Category[] = ["vps", "dedicated"];
const PROVIDERS = Object.keys(PROVIDER_META) as Provider[];
const CPU_BRANDS: Exclude<CpuBrand, "unknown">[] = ["intel", "amd"];

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[10px] uppercase tracking-wide text-muted/70">{label}</span>
      {children}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xl font-bold">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    provider?: string;
    sort?: string;
    workload?: string;
    location?: string;
    cpuBrand?: string;
    currency?: string;
  }>;
}) {
  const params = await searchParams;
  const category = params.category as Category | undefined;
  const providerParam = params.provider ?? "";
  const locationParam = params.location ?? "";
  const selectedProviders = providerParam.split(",").filter(Boolean) as Provider[];
  const selectedLocations = locationParam.split(",").filter(Boolean);
  const sort: SortKey =
    params.sort === "value"
      ? "value"
      : params.sort === "specValue"
        ? "specValue"
        : params.sort === "rating"
          ? "rating"
          : "price";
  const workload: BenchmarkMetric = params.workload === "single" ? "single" : "multi";
  const cpuBrand = (CPU_BRANDS as string[]).includes(params.cpuBrand ?? "") ? (params.cpuBrand as CpuBrand) : undefined;
  const currency: DisplayCurrency = SUPPORTED_DISPLAY_CURRENCIES.includes(params.currency as DisplayCurrency)
    ? (params.currency as DisplayCurrency)
    : "EUR";

  const [allOffers, feed, locations] = await Promise.all([
    getOfferFeed({}, "multi", "price"),
    getOfferFeed({ category, provider: selectedProviders, location: selectedLocations }, workload, sort, cpuBrand),
    getCachedLocations(),
  ]);
  const cheapest = allOffers.reduce<number | null>(
    (min, o) => (o.priceMonthlyEur != null && (min === null || o.priceMonthlyEur < min) ? o.priceMonthlyEur : min),
    null
  );

  const pageOffers = feed.slice(0, PAGE_SIZE);
  const hasMore = feed.length > PAGE_SIZE;

  // provider/location keep their raw comma-joined strings here so switching category/sort/etc.
  // (still plain links) doesn't clobber a multi-select made via MultiSelectDropdown (client-side)
  const linkFor = (overrides: Record<string, string | undefined>) => {
    const merged = { category, provider: providerParam || undefined, sort, workload, location: locationParam || undefined, cpuBrand, currency, ...overrides };
    const qs = new URLSearchParams(
      Object.entries(merged).filter(([k, v]) => v && !(k === "currency" && v === "EUR")) as [string, string][]
    ).toString();
    return `/?${qs}`;
  };
  const removeProvider = (p: string) => linkFor({ provider: selectedProviders.filter((x) => x !== p).join(",") || undefined });
  const removeLocation = (l: string) => linkFor({ location: selectedLocations.filter((x) => x !== l).join(",") || undefined });

  const providerOptions = PROVIDERS.map((p) => ({
    value: p,
    label: PROVIDER_META[p].displayName,
    icon: <ProviderLogo provider={p} size={16} />,
  }));
  const locationOptions = locations.map((l) => ({
    value: l,
    label: l,
    icon: flagFor(l) ? <span>{flagFor(l)}</span> : undefined,
  }));
  const sortMeta: Record<SortKey, { label: string; icon: React.ReactNode }> = {
    price: { label: "price", icon: <TagIcon /> },
    value: { label: "value score", icon: <TrendingUpIcon /> },
    specValue: { label: "value (no benchmark)", icon: <TrendingUpIcon /> },
    rating: { label: "rating", icon: <StarIcon /> },
  };
  const sortOptions = (Object.keys(sortMeta) as SortKey[]).map((key) => ({
    href: linkFor({ sort: key }),
    label: sortMeta[key].label,
    icon: sortMeta[key].icon,
    active: sort === key,
  }));

  const cpuBrandOptions = [
    { href: linkFor({ cpuBrand: undefined }), label: "Any CPU brand", active: !cpuBrand },
    ...CPU_BRANDS.map((b) => ({
      href: linkFor({ cpuBrand: b }),
      label: b === "intel" ? "Intel" : "AMD",
      icon: <span className="inline-flex items-center h-4"><CpuLogo brand={b} size={13} /></span>,
      active: cpuBrand === b,
    })),
  ];

  return (
    <main className="max-w-6xl mx-auto p-6 sm:p-10 w-full">
      <section className="pt-2 pb-8 mb-8 border-b border-border">
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight mb-3 max-w-2xl">
          Compare hosting <span className="text-accent">on real specs</span>, not marketing copy
        </h1>
        <p className="text-muted max-w-xl mb-6">
          CPU benchmarks, network, traffic, and DDoS protection, normalized to EUR/month and
          ranked by an actual value score across every provider we track.
        </p>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Stat label="offers tracked" value={allOffers.length} />
          <Stat label="providers" value={PROVIDERS.length} />
          <Stat label="locations" value={locations.length} />
          {cheapest != null && <Stat label="from" value={`${formatPrice(cheapest, currency)}/mo`} />}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface mb-8">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 bg-background/40 border-b border-border rounded-t-xl">
          <FilterGroup label="category">
            <Segmented
              active={category ?? "all"}
              options={[
                { key: "all", href: linkFor({ category: undefined }), label: "all categories", icon: <LayersIcon /> },
                ...CATEGORIES.map((c) => ({ key: c, href: linkFor({ category: c }), label: c, icon: <ServerIcon /> })),
              ]}
            />
          </FilterGroup>

          <div className="hidden sm:block h-8 w-px bg-border" />

          <FilterGroup label="sort by">
            <Dropdown
              name="filters"
              icon={sortMeta[sort].icon}
              currentLabel={sortMeta[sort].label}
              options={sortOptions}
            />
          </FilterGroup>

          {sort === "value" && (
            <FilterGroup label="cpu workload">
              <Segmented
                active={workload}
                options={[
                  {
                    key: "multi",
                    href: linkFor({ workload: "multi" }),
                    label: "multi-thread",
                    icon: <CpuIcon />,
                    title: "Weights CPU by PassMark multithread score — batch jobs, builds, many concurrent processes",
                  },
                  {
                    key: "single",
                    href: linkFor({ workload: "single" }),
                    label: "single-thread",
                    icon: <CpuIcon />,
                    title: "Weights CPU by Geekbench single-core score — Minecraft/game servers, latency-sensitive apps",
                  },
                ]}
              />
            </FilterGroup>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 px-4 py-3">
          <MultiSelectDropdown
            name="provider"
            icon={<ServerIcon />}
            allLabel="All providers"
            singularLabel="provider"
            pluralLabel="providers"
            searchPlaceholder="search providers…"
            options={providerOptions}
          />
          {locations.length > 0 && (
            <MultiSelectDropdown
              name="location"
              icon={<MapPinIcon />}
              allLabel="All locations"
              singularLabel="location"
              pluralLabel="locations"
              searchPlaceholder="search locations…"
              options={locationOptions}
            />
          )}
          <Dropdown
            name="filters"
            icon={<CpuIcon />}
            currentLabel={cpuBrand ? (cpuBrand === "intel" ? "Intel" : "AMD") : "Any CPU brand"}
            currentIcon={cpuBrand ? <CpuLogo brand={cpuBrand} size={13} /> : undefined}
            options={cpuBrandOptions}
          />
        </div>

        {(selectedProviders.length > 0 || selectedLocations.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
            {selectedProviders.map((p) => (
              <a
                key={`p-${p}`}
                href={removeProvider(p)}
                className="flex items-center gap-1.5 text-xs pl-2 pr-1.5 py-1 rounded-full bg-accent/10 text-accent border border-accent/30 hover:bg-accent/20 transition-colors"
              >
                <ProviderLogo provider={p} size={12} />
                {PROVIDER_META[p].displayName}
                <span aria-hidden className="text-accent/70">×</span>
              </a>
            ))}
            {selectedLocations.map((l) => (
              <a
                key={`l-${l}`}
                href={removeLocation(l)}
                className="flex items-center gap-1.5 text-xs pl-2 pr-1.5 py-1 rounded-full bg-accent/10 text-accent border border-accent/30 hover:bg-accent/20 transition-colors"
              >
                {flagFor(l) && <span>{flagFor(l)}</span>}
                {l}
                <span aria-hidden className="text-accent/70">×</span>
              </a>
            ))}
          </div>
        )}
      </section>

      {sort === "value" && (
        <div className="rounded-lg border border-accent/30 bg-accent/5 p-4 mb-6 flex gap-3 text-sm">
          <InfoIcon size={16} className="text-accent shrink-0 mt-0.5" />
          <div>
            <span className="text-foreground font-medium">sorted by value score</span> — a
            weighted estimate of specs-per-euro, not just the cheapest plan. It factors in the
            CPU&apos;s real {workload === "single" ? "single-thread" : "multi-thread"} benchmark
            (scaled to how many cores you actually get), RAM, disk, network speed, traffic
            allowance, DDoS protection tier, and whether resources are dedicated or shared —
            then divides all of that by the monthly price. Offers with an unpublished CPU model
            are scored against the dataset&apos;s median CPU with a penalty for the uncertainty,
            rather than assumed to be either great or terrible.
          </div>
        </div>
      )}

      {sort === "specValue" && (
        <div className="rounded-lg border border-accent/30 bg-accent/5 p-4 mb-6 flex gap-3 text-sm">
          <InfoIcon size={16} className="text-accent shrink-0 mt-0.5" />
          <div>
            <span className="text-foreground font-medium">sorted by value (no benchmark)</span> —
            the same value score, but the CPU term is raw core count only, with no PassMark/
            Geekbench benchmark data pulled in. Use this if you don&apos;t trust the benchmark
            weighting, or want a ranking that doesn&apos;t change if a benchmark figure turns out
            to be wrong.
          </div>
        </div>
      )}

      {sort === "rating" && (
        <div className="rounded-lg border border-accent/30 bg-accent/5 p-4 mb-6 flex gap-3 text-sm">
          <InfoIcon size={16} className="text-accent shrink-0 mt-0.5" />
          <div>
            <span className="text-foreground font-medium">sorted by rating</span> — verified user
            reviews, highest first. To keep one early 1-star or 5-star review from swinging an
            offer to an extreme, each offer&apos;s average is blended with 3 neutral (3/5)
            votes; the badge on each card still shows the real average, this only affects
            ordering. Offers with no reviews yet settle at that same neutral baseline instead of
            being buried at the bottom.
          </div>
        </div>
      )}

      {pageOffers.length === 0 ? (
        <p className="text-muted">
          No offers yet. Run <code className="bg-surface border border-border px-1 rounded">bun run scrape</code> to populate the database.
        </p>
      ) : (
        <InfiniteOfferGrid
          key={`${category}|${providerParam}|${locationParam}|${sort}|${workload}|${cpuBrand}`}
          initialOffers={pageOffers}
          initialHasMore={hasMore}
          query={{ category, provider: providerParam || undefined, location: locationParam || undefined, sort, workload, cpuBrand }}
          sort={sort}
          currency={currency}
        />
      )}
    </main>
  );
}
