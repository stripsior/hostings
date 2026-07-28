import { unstable_cache } from "next/cache";
import { getOffers, getBenchmarksForModels, getMedianBenchmark, getLocations, type BenchmarkMetric } from "./db";
import { getAverageRatingsForOffers, smoothedRating } from "./reviews";
import { valueScore } from "./score";
import { cpuBrand, type CpuBrand } from "./cpuBrand";
import type { OfferRow } from "./types";

export interface ScoredOffer extends OfferRow {
  score: number | null;
  // same formula, but CPU is scored on raw core count only — no benchmark data involved.
  // for users who don't trust/want the benchmark weighting to drive the ranking at all.
  specScore: number | null;
  multi?: number | null;
  single?: number | null;
  avgRating?: number | null;
  reviewCount?: number;
  // Bayesian-smoothed rating (3 neutral votes blended in) — sort-only, never displayed as-is
  sortRating: number;
}

export type SortKey = "price" | "value" | "specValue" | "rating";
export type OfferFilter = { category?: string; provider?: string[]; location?: string[] };

export const PAGE_SIZE = 24;

// offers only change on scrape (daily cron + manual admin trigger) or a review being
// approved/rejected, both of which call revalidateTag("offers") — so this can cache
// aggressively without going stale in practice
const computeScoredOffers = unstable_cache(
  async (filter: OfferFilter, workload: BenchmarkMetric): Promise<ScoredOffer[]> => {
    const offersRaw = await getOffers(filter);
    const models = [...new Set(offersRaw.map((o) => o.cpuModel).filter((m): m is string => !!m))];
    const [benchmarks, medianScore, ratings] = await Promise.all([
      getBenchmarksForModels(models),
      getMedianBenchmark(workload),
      getAverageRatingsForOffers(offersRaw.map((o) => o.id)),
    ]);
    return offersRaw.map((o) => {
      const b = o.cpuModel ? benchmarks.get(o.cpuModel) : undefined;
      // no real benchmark for this offer's CPU (model unknown, or known but unbenchmarked) —
      // score it as a typical/median chip instead of the harsh "no CPU" floor. multi/single
      // below stay the real (possibly missing) values — only the score gets the median stand-in.
      const benchmarkForScore = b?.[workload] ?? medianScore ?? undefined;
      const rating = ratings.get(o.id);
      return {
        ...o,
        score: valueScore(o, workload, benchmarkForScore),
        specScore: valueScore(o, workload, undefined),
        multi: b?.multi,
        single: b?.single,
        avgRating: rating?.avg,
        reviewCount: rating?.count,
        sortRating: rating?.smoothed ?? smoothedRating(0, 0),
      };
    });
  },
  ["scored-offers"],
  { revalidate: 300, tags: ["offers"] }
);

export const getCachedLocations = unstable_cache(getLocations, ["offer-locations"], {
  revalidate: 300,
  tags: ["offers"],
});

// full sorted feed for a filter — pagination is just slicing this (dataset is small enough
// that DB-level pagination isn't worth the complexity; the cost we're avoiding by caching is
// the repeated DB round-trip + benchmark/rating join + score computation, not the slice itself).
// cpuBrand isn't a DB column (derived from the cpuModel string), so it's filtered here in
// memory rather than pushed into the cached query.
export async function getOfferFeed(
  filter: OfferFilter,
  workload: BenchmarkMetric,
  sort: SortKey,
  brand?: CpuBrand
): Promise<ScoredOffer[]> {
  // sort multi-value filters before hitting the cache so ?provider=a,b and ?provider=b,a
  // share one cache entry instead of fragmenting into two
  const normalizedFilter: OfferFilter = {
    category: filter.category,
    provider: filter.provider?.length ? [...filter.provider].sort() : undefined,
    location: filter.location?.length ? [...filter.location].sort() : undefined,
  };
  const offers = await computeScoredOffers(normalizedFilter, workload);
  const filtered = brand ? offers.filter((o) => cpuBrand(o.cpuModel) === brand) : offers;
  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sort === "value") return (b.score ?? -1) - (a.score ?? -1);
    if (sort === "specValue") return (b.specScore ?? -1) - (a.specScore ?? -1);
    if (sort === "rating") return b.sortRating - a.sortRating;
    return (a.priceMonthlyEur ?? Infinity) - (b.priceMonthlyEur ?? Infinity);
  });
  return sorted;
}
