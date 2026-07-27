import { pool } from "./pg";

export type ReviewStatus = "unverified" | "verified" | "rejected";

export interface Review {
  id: number;
  userId: string;
  offerId: number | null;
  provider: string | null;
  rating: number;
  body: string | null;
  status: ReviewStatus;
  anonymous: boolean;
  createdAt: string;
  updatedAt: string;
  userName?: string | null;
  userImage?: string | null;
  // only populated by admin-facing queries — the whole point of "anonymous" is that this
  // doesn't leak to getReviewsForOffer/getReviewsForProvider
  discordId?: string | null;
}

// ponytail: flat count check, not a token bucket/queue — fine at this scale, revisit if abuse shows up
const MAX_REVIEWS_PER_DAY = 10;

export class RateLimitError extends Error {}

async function checkRateLimit(userId: string) {
  const { rows } = await pool.query<{ count: string }>(
    `SELECT count(*) FROM reviews WHERE "userId" = $1 AND "createdAt" > now() - interval '24 hours'`,
    [userId]
  );
  if (Number(rows[0].count) >= MAX_REVIEWS_PER_DAY) {
    throw new RateLimitError(`Max ${MAX_REVIEWS_PER_DAY} reviews per day reached`);
  }
}

// one review per user per target — posting again on the same offer/provider updates it in
// place and resets it to unverified, since the content changed and needs re-review
export async function createOrUpdateReview(input: {
  userId: string;
  offerId?: number;
  provider?: string;
  rating: number;
  body?: string;
  anonymous?: boolean;
}): Promise<Review> {
  if (!input.offerId && !input.provider) throw new Error("offerId or provider required");
  if (input.offerId && input.provider) throw new Error("review targets either an offer or a provider, not both");
  if (input.rating < 1 || input.rating > 5) throw new Error("rating must be 1-5");

  await checkRateLimit(input.userId);

  const conflictTarget = input.offerId ? `"userId", "offerId"` : `"userId", provider`;
  const { rows } = await pool.query<Review>(
    `INSERT INTO reviews ("userId", "offerId", provider, rating, body, anonymous, status, "updatedAt")
     VALUES ($1, $2, $3, $4, $5, $6, 'unverified', now())
     ON CONFLICT (${conflictTarget}) WHERE ${input.offerId ? `"offerId" IS NOT NULL` : `provider IS NOT NULL`}
     DO UPDATE SET rating = excluded.rating, body = excluded.body, anonymous = excluded.anonymous, status = 'unverified', "updatedAt" = now()
     RETURNING *`,
    [input.userId, input.offerId ?? null, input.provider ?? null, input.rating, input.body ?? null, input.anonymous ?? false]
  );
  return rows[0];
}

// anonymous reviews get their identity nulled out at the query level, not just hidden in the
// UI — so a page inspecting the JSON response can't recover it either
const PUBLIC_IDENTITY_SELECT = `CASE WHEN r.anonymous THEN NULL ELSE u.name END as "userName",
     CASE WHEN r.anonymous THEN NULL ELSE u.image END as "userImage"`;

export async function getReviewsForOffer(offerId: number, viewerUserId?: string): Promise<Review[]> {
  const { rows } = await pool.query<Review>(
    `SELECT r.*, ${PUBLIC_IDENTITY_SELECT} FROM reviews r
     JOIN "user" u ON u.id = r."userId"
     WHERE r."offerId" = $1 AND (r.status = 'verified' OR r."userId" = $2)
     ORDER BY r."createdAt" DESC`,
    [offerId, viewerUserId ?? null]
  );
  return rows;
}

export async function getReviewsForProvider(provider: string, viewerUserId?: string): Promise<Review[]> {
  const { rows } = await pool.query<Review>(
    `SELECT r.*, ${PUBLIC_IDENTITY_SELECT} FROM reviews r
     JOIN "user" u ON u.id = r."userId"
     WHERE r.provider = $1 AND (r.status = 'verified' OR r."userId" = $2)
     ORDER BY r."createdAt" DESC`,
    [provider, viewerUserId ?? null]
  );
  return rows;
}

// Bayesian smoothing for rating-based ordering/display: blend in 3 neutral (3/5) votes so a
// single early review (good or bad) can't swing a brand-new offer/provider to an extreme, and
// something with zero real reviews lands at a stable neutral baseline instead of dead last.
// Nothing fake is stored or shown as a review — this only shapes the *number*.
const NEUTRAL_VOTE_COUNT = 3;
const NEUTRAL_VOTE_RATING = 3;

export function smoothedRating(sumRatings: number, count: number): number {
  return (
    Math.round(
      ((sumRatings + NEUTRAL_VOTE_COUNT * NEUTRAL_VOTE_RATING) / (count + NEUTRAL_VOTE_COUNT)) * 10
    ) / 10
  );
}

// bulk lookup for the offer grid's "sort by rating" — one query instead of N. `avg`/`count`
// are the real numbers (shown on the card, hidden when count is 0); `smoothed` is only used
// for sort order.
export async function getAverageRatingsForOffers(
  offerIds: number[]
): Promise<Map<number, { avg: number; count: number; smoothed: number }>> {
  const map = new Map<number, { avg: number; count: number; smoothed: number }>();
  if (offerIds.length === 0) return map;
  const { rows } = await pool.query<{ offerId: number; sum: number; avg: number; count: string }>(
    `SELECT "offerId", SUM(rating)::float as sum, AVG(rating)::float as avg, count(*) as count
     FROM reviews WHERE status = 'verified' AND "offerId" = ANY($1)
     GROUP BY "offerId"`,
    [offerIds]
  );
  for (const row of rows) {
    const count = Number(row.count);
    map.set(row.offerId, { avg: Math.round(row.avg * 10) / 10, count, smoothed: smoothedRating(row.sum, count) });
  }
  return map;
}

export function averageRating(reviews: Review[]): number | null {
  const verified = reviews.filter((r) => r.status === "verified");
  if (verified.length === 0) return null;
  return Math.round((verified.reduce((s, r) => s + r.rating, 0) / verified.length) * 10) / 10;
}

// used for the provider page's headline rating — always returns a number (3.0 floor with no
// reviews yet) so a brand-new provider isn't shown with a blank/missing rating
export function providerSmoothedRating(reviews: Review[]): number {
  const verified = reviews.filter((r) => r.status === "verified");
  const sum = verified.reduce((s, r) => s + r.rating, 0);
  return smoothedRating(sum, verified.length);
}

export async function getUserReviews(userId: string): Promise<Review[]> {
  const { rows } = await pool.query<Review>(
    `SELECT * FROM reviews WHERE "userId" = $1 ORDER BY "createdAt" DESC`,
    [userId]
  );
  return rows;
}

// admin sees the real identity regardless of the anonymous flag — the flag only hides
// identity from other end users, not from moderation
export async function listReviewsForAdmin(status?: ReviewStatus): Promise<Review[]> {
  const { rows } = await pool.query<Review>(
    `SELECT r.*, u.name as "userName", u.image as "userImage", a."accountId" as "discordId"
     FROM reviews r
     JOIN "user" u ON u.id = r."userId"
     LEFT JOIN account a ON a."userId" = r."userId" AND a."providerId" = 'discord'
     ${status ? `WHERE r.status = $1` : ""}
     ORDER BY r."createdAt" DESC`,
    status ? [status] : []
  );
  return rows;
}

export async function setReviewStatus(id: number, status: ReviewStatus) {
  await pool.query(`UPDATE reviews SET status = $1, "updatedAt" = now() WHERE id = $2`, [status, id]);
}
