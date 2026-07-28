import type { BenchmarkMetric } from "./db";
import type { OfferRow } from "./types";

// ponytail: naive weighted spec score, good enough for ranking comparable VPS/dedicated plans.
// CPU weight uses the real benchmark score (scraped+cached via cpuBenchmark.ts) when we have
// one for that model — "multi" (PassMark CPU-Mark) for throughput-bound workloads, "single"
// (Geekbench 6 single-core) for latency-bound ones like Minecraft/game servers — so a Xeon E5
// core and a Ryzen 9 core aren't treated as equal. Falls back to a flat cores*3 guess otherwise.
export function valueScore(
  o: OfferRow,
  metric: BenchmarkMetric = "multi",
  benchmark?: number | null
): number | null {
  if (!o.priceMonthlyEur || o.priceMonthlyEur <= 0) return null;

  // single-core scores (hundreds-low thousands) live on a different scale than multi (tens
  // of thousands); divisor differs so both land in a comparable "weight per euro" range
  //
  // bug this guards against: several providers (e.g. datalix) share one physical CPU model
  // across a whole line of VPS tiers — a 1-vCore plan and a 32-vCore plan on the same host
  // both report that host's cpuModel. The "multi" (whole-chip) benchmark score belongs to the
  // full chip, not to a 1-vCore slice of it, so it must scale down with how many cores you
  // actually get.
  //
  // "single" doesn't need the same linear scaling — a single thread isn't literally faster
  // with more cores — but a 1-vCore slice of a shared host still isn't the same as owning that
  // core outright: your thread still competes for physical-core time against other tenants'
  // vCPUs, so even single-thread latency takes a contention hit on oversubscribed shared
  // resources. Dedicated cores (VDS/dedicated servers) get full credit; shared vCPUs get a
  // milder, sub-linear haircut that grows with how thin the slice is.
  const ASSUMED_HOST_CORES = 16; // rough median across our dataset's CPUs (10-22 cores)
  const rawCoreShare = Math.min(1, (o.cpuCores ?? ASSUMED_HOST_CORES) / ASSUMED_HOST_CORES);
  const coreShare =
    metric === "single" ? (o.dedicatedResources ? 1 : 0.5 + 0.5 * rawCoreShare) : rawCoreShare;
  // callers pass the dataset's median benchmark when this offer's CPU is unknown or
  // unbenchmarked (e.g. OVH's API never discloses a chip name at all) — scoring it as a
  // typical/median chip instead of assuming the worst. `benchmark` is only null/undefined
  // when NO CPU in the whole dataset has been benchmarked yet (cold cache); that's the one
  // case left with a real floor estimate, since there's no median to fall back to either.
  const cpuWeight = benchmark
    ? (benchmark / (metric === "single" ? 50 : 1000)) * coreShare
    : (o.cpuCores ?? 0) * 1;

  // network speed: cap, and squash hard — a flat 2Gbit uplink is nearly every VPS tier a
  // provider sells, so left uncapped-but-linear it was contributing more raw weight than RAM
  // on cheap plans (a tiebreaker term dominating the actual spec it's supposed to tie-break)
  const networkWeight = Math.min(o.networkSpeedMbps ?? 0, 10000) / 1000;

  // RAM/disk: sqrt, not linear — going from 2GB to 384GB RAM isn't 192x the real-world value,
  // and a linear sum let raw capacity on huge dedicated boxes swamp price the same way network
  // did on tiny ones. sqrt keeps "more is better" without one offer's single spec axis
  // outweighing everything else (cpu/traffic/ddos) combined.
  let weight = Math.sqrt(o.ramGb ?? 0) * 3 + Math.sqrt(o.diskGb ?? 0) * 0.7 + cpuWeight + networkWeight;

  // the rest are multipliers on the whole score, not flat point deltas — an additive bonus/
  // penalty gets drowned out on very cheap plans (score = weight/price, and price can be a
  // couple euros), so a weak DDoS tier or a tight traffic cap has to shrink the *whole* score
  // proportionally to actually move a bargain-priced but poorly-protected plan down the ranking

  // shared/oversubscribed vCPU resources don't reliably deliver their listed spec under load
  // the way guaranteed/dedicated cores do — dock shared offers a flat 20%
  if (!o.dedicatedResources) weight *= 0.8;

  // unknown CPU model: even with the median-CPU stand-in above, dock the whole score a bit —
  // we're recommending this offer on incomplete information, that's a real risk, not just a
  // missing data point to shrug off
  if (!o.cpuModel) weight *= 0.85;

  // traffic: unmetered is a real advantage; a metered cap scales down toward a floor the
  // tighter it is (5TB and under is a real constraint for anything but a toy project)
  weight *= o.unmetered ? 1.15 : o.bandwidthTb ? 0.6 + Math.min(o.bandwidthTb, 20) / 20 * 0.4 : 0.75;

  // DDoS tier (1-5, editorial call — see ddosRating.ts): tier 3 ("included, capacity
  // unpublished") is the neutral baseline at 1.0x; tier 1 more than halves the score, tier 5
  // adds a third — strong enough that a cheap-but-unprotected plan can't just out-price it
  if (o.antiDdosTier) weight *= 0.4 + o.antiDdosTier * 0.2;

  if (weight <= 0) return null;
  return Math.round((weight / o.priceMonthlyEur) * 100) / 100;
}
