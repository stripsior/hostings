import { PROVIDER_META } from "./providerMeta";
import type { Provider } from "./types";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000";

// ponytail: fire-and-forget notification, not a queue — a failed/slow Discord webhook must
// never block or fail the user's review submission, so callers should not await this for
// correctness, only log if it errors.
export async function notifyNewReview(review: {
  userName: string;
  anonymous: boolean;
  rating: number;
  body?: string;
  offer?: { id: number; name: string; provider: Provider };
  provider?: Provider;
}): Promise<void> {
  const url = process.env.DISCORD_REVIEW_WEBHOOK_URL;
  if (!url) return;

  const target = review.offer
    ? `${PROVIDER_META[review.offer.provider].displayName} — ${review.offer.name}`
    : review.provider
      ? PROVIDER_META[review.provider].displayName
      : "unknown";
  const link = review.offer ? `${baseUrl}/offer/${review.offer.id}` : `${baseUrl}/provider/${review.provider}`;

  const embed = {
    title: `New review: ${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)}`,
    description: review.body || undefined,
    url: link,
    color: 0xf4f4f5,
    fields: [
      { name: "Target", value: target, inline: true },
      { name: "By", value: review.anonymous ? `${review.userName} (posted anonymously)` : review.userName, inline: true },
    ],
    timestamp: new Date().toISOString(),
  };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ embeds: [embed] }),
    });
    if (!res.ok) console.error(`Discord review webhook returned ${res.status}`);
  } catch (err) {
    console.error("Discord review webhook failed:", err);
  }
}
