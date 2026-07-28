import type { Offer, OfferRow } from "./types";
import { DDOS_RATINGS } from "./ddosRating";
import { toEur } from "./currency";
import { pool } from "./pg";

export { toEur };

// ponytail: fire-and-await once at module load, every query below awaits this first so
// nothing races the schema creation on cold start
const ready = (async () => {
  await pool.query(`
  CREATE TABLE IF NOT EXISTS offers (
    id SERIAL PRIMARY KEY,
    provider TEXT NOT NULL,
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    "priceMonthly" DOUBLE PRECISION NOT NULL,
    currency TEXT NOT NULL,
    "priceMonthlyEur" DOUBLE PRECISION,
    "cpuCores" DOUBLE PRECISION,
    "cpuModel" TEXT,
    "ramGb" DOUBLE PRECISION,
    "diskGb" DOUBLE PRECISION,
    "diskType" TEXT,
    "bandwidthTb" DOUBLE PRECISION,
    unmetered BOOLEAN,
    "dedicatedResources" BOOLEAN,
    "networkSpeedMbps" DOUBLE PRECISION,
    "antiDdosTier" INTEGER,
    "antiDdosNote" TEXT,
    "specsJson" TEXT,
    "scrapedAt" TEXT NOT NULL,
    UNIQUE(provider, category, name)
  );

  CREATE TABLE IF NOT EXISTS cpu_benchmarks (
    "cpuModel" TEXT NOT NULL,
    metric TEXT NOT NULL,
    score INTEGER,
    "fetchedAt" TEXT NOT NULL,
    PRIMARY KEY ("cpuModel", metric)
  );

  -- target is either an offer or a whole provider, never both/neither
  CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "offerId" INTEGER REFERENCES offers(id) ON DELETE CASCADE,
    provider TEXT,
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    body TEXT,
    status TEXT NOT NULL DEFAULT 'unverified' CHECK (status IN ('unverified', 'verified', 'rejected')),
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (("offerId" IS NOT NULL) <> (provider IS NOT NULL))
  );

  -- hides the reviewer's name/avatar from public review lists; admins always see the real
  -- identity (and Discord account id) regardless of this flag
  ALTER TABLE reviews ADD COLUMN IF NOT EXISTS anonymous BOOLEAN NOT NULL DEFAULT false;

  CREATE UNIQUE INDEX IF NOT EXISTS reviews_user_offer_uniq ON reviews("userId", "offerId") WHERE "offerId" IS NOT NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS reviews_user_provider_uniq ON reviews("userId", provider) WHERE provider IS NOT NULL;

  ALTER TABLE offers ADD COLUMN IF NOT EXISTS locations TEXT[];
  `);

  // a plan can be available in more than one datacenter (e.g. OVH), so the old single
  // "location" column became an array — one-time backfill + drop, guarded so it's a no-op
  // once the column is gone
  const { rows: legacyCol } = await pool.query<{ exists: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'offers' AND column_name = 'location') as exists`
  );
  if (legacyCol[0]?.exists) {
    await pool.query(
      `UPDATE offers SET locations = ARRAY[location] WHERE location IS NOT NULL AND locations IS NULL`
    );
    await pool.query(`ALTER TABLE offers DROP COLUMN location`);
  }
})();

export type BenchmarkMetric = "multi" | "single";

export async function getCachedBenchmark(
  cpuModel: string,
  metric: BenchmarkMetric
): Promise<number | null | undefined> {
  await ready;
  const { rows } = await pool.query<{ score: number | null }>(
    `SELECT score FROM cpu_benchmarks WHERE "cpuModel" = $1 AND metric = $2`,
    [cpuModel, metric]
  );
  const row = rows[0];
  return row?.score ?? (row ? null : undefined); // undefined = never looked up, null = looked up, not found
}

export async function cacheBenchmark(cpuModel: string, metric: BenchmarkMetric, score: number | null) {
  await ready;
  await pool.query(
    `INSERT INTO cpu_benchmarks ("cpuModel", metric, score, "fetchedAt") VALUES ($1, $2, $3, $4)
     ON CONFLICT ("cpuModel", metric) DO UPDATE SET score = excluded.score, "fetchedAt" = excluded."fetchedAt"`,
    [cpuModel, metric, score, new Date().toISOString()]
  );
}

// batched lookup — avoids N+1 queries when rendering a whole offer grid
export async function getBenchmarksForModels(
  models: string[]
): Promise<Map<string, Record<BenchmarkMetric, number | null>>> {
  await ready;
  const map = new Map<string, Record<BenchmarkMetric, number | null>>();
  if (models.length === 0) return map;
  const { rows } = await pool.query<{ cpuModel: string; metric: BenchmarkMetric; score: number | null }>(
    `SELECT "cpuModel", metric, score FROM cpu_benchmarks WHERE "cpuModel" = ANY($1)`,
    [models]
  );
  for (const row of rows) {
    const entry = map.get(row.cpuModel) ?? { multi: null, single: null };
    entry[row.metric] = row.score;
    map.set(row.cpuModel, entry);
  }
  return map;
}

// fallback for offers with no benchmarked CPU (unknown model, or a known model cpu-monkey
// doesn't have) — scoring them with a "no CPU" floor tanks providers like OVH whose API never
// discloses a CPU model at all, even though the actual hardware is presumably a normal modern
// chip. The dataset's median score is a much fairer stand-in than assuming the worst.
export async function getMedianBenchmark(metric: BenchmarkMetric): Promise<number | null> {
  await ready;
  const { rows } = await pool.query<{ median: number | null }>(
    `SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY score) as median
     FROM cpu_benchmarks WHERE metric = $1 AND score IS NOT NULL`,
    [metric]
  );
  return rows[0]?.median ?? null;
}

export async function upsertOffer(offer: Offer) {
  await ready;
  // DDoS rating is a provider-wide editorial call (see ddosRating.ts), not scraped per-offer
  const ddos = DDOS_RATINGS[offer.provider];
  await pool.query(
    `INSERT INTO offers
       (provider, category, name, url, "priceMonthly", currency, "priceMonthlyEur",
        "cpuCores", "cpuModel", "ramGb", "diskGb", "diskType", "bandwidthTb", unmetered, "dedicatedResources", locations,
        "networkSpeedMbps", "antiDdosTier", "antiDdosNote", "specsJson", "scrapedAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
     ON CONFLICT (provider, category, name) DO UPDATE SET
       url = excluded.url, "priceMonthly" = excluded."priceMonthly", currency = excluded.currency,
       "priceMonthlyEur" = excluded."priceMonthlyEur", "cpuCores" = excluded."cpuCores", "cpuModel" = excluded."cpuModel",
       "ramGb" = excluded."ramGb", "diskGb" = excluded."diskGb", "diskType" = excluded."diskType",
       "bandwidthTb" = excluded."bandwidthTb", unmetered = excluded.unmetered,
       "dedicatedResources" = excluded."dedicatedResources", locations = excluded.locations,
       "networkSpeedMbps" = excluded."networkSpeedMbps", "antiDdosTier" = excluded."antiDdosTier",
       "antiDdosNote" = excluded."antiDdosNote", "specsJson" = excluded."specsJson", "scrapedAt" = excluded."scrapedAt"`,
    [
      offer.provider,
      offer.category,
      offer.name,
      offer.url,
      offer.priceMonthly,
      offer.currency,
      toEur(offer.priceMonthly, offer.currency),
      offer.cpuCores ?? null,
      offer.cpuModel ?? null,
      offer.ramGb ?? null,
      offer.diskGb ?? null,
      offer.diskType ?? null,
      offer.bandwidthTb ?? null,
      offer.unmetered ?? false,
      // dedicated servers always give you the whole physical machine, regardless of whether
      // the scraper explicitly said so
      offer.dedicatedResources || offer.category === "dedicated",
      offer.locations?.length ? offer.locations : null,
      offer.networkSpeedMbps ?? null,
      ddos?.tier ?? null,
      ddos?.note ?? null,
      offer.specs ? JSON.stringify(offer.specs) : null,
      new Date().toISOString(),
    ]
  );
}

export async function getOffers(filter?: {
  category?: string;
  provider?: string[];
  location?: string[];
}): Promise<OfferRow[]> {
  await ready;
  const params: (string | string[])[] = [];
  const clauses: string[] = [];
  if (filter?.category) {
    params.push(filter.category);
    clauses.push(`category = $${params.length}`);
  }
  if (filter?.provider?.length) {
    params.push(filter.provider);
    clauses.push(`provider = ANY($${params.length})`);
  }
  if (filter?.location?.length) {
    params.push(filter.location);
    // overlap: true if this offer's locations array shares at least one value with the filter
    clauses.push(`locations && $${params.length}::text[]`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const { rows } = await pool.query<OfferRow>(
    `SELECT * FROM offers ${where} ORDER BY "priceMonthlyEur" ASC`,
    params
  );
  return rows;
}

export async function getOfferById(id: number): Promise<OfferRow | undefined> {
  await ready;
  const { rows } = await pool.query<OfferRow>(`SELECT * FROM offers WHERE id = $1`, [id]);
  return rows[0];
}

export async function getLocations(): Promise<string[]> {
  await ready;
  const { rows } = await pool.query<{ location: string }>(
    `SELECT DISTINCT unnest(locations) as location FROM offers WHERE locations IS NOT NULL ORDER BY 1`
  );
  return rows.map((r) => r.location);
}

// deletes only offers that genuinely disappeared from this scrape (discontinued plans) —
// everything still present was already updated in place by upsertOffer's ON CONFLICT, so
// its id (and any reviews pointing at it) survives. Deliberately a no-op on an empty `keep`
// list: a scraper returning zero offers is far more likely a parsing bug than a provider
// dropping their entire lineup, and wiping every offer (cascading to every review on them)
// on that kind of failure would be a lot worse than leaving stale data for one run.
export async function pruneStaleOffers(provider: string, keep: { category: string; name: string }[]) {
  await ready;
  if (keep.length === 0) return;
  await pool.query(
    `DELETE FROM offers o
     WHERE o.provider = $1
       AND NOT EXISTS (
         SELECT 1 FROM unnest($2::text[], $3::text[]) AS k(category, name)
         WHERE k.category = o.category AND k.name = o.name
       )`,
    [provider, keep.map((k) => k.category), keep.map((k) => k.name)]
  );
}
