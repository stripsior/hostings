import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { getOfferFeed } from "@/lib/offersFeed";
import { PROVIDER_META } from "@/lib/providerMeta";
import { formatPrice, SUPPORTED_DISPLAY_CURRENCIES, type DisplayCurrency } from "@/lib/currency";
import { ProviderLogo } from "@/components/ProviderLogo";
import { OfferCard } from "@/components/OfferCard";
import type { Provider } from "@/lib/types";
import type { BenchmarkMetric } from "@/lib/db";
import { getSession } from "@/lib/admin";
import { getReviewsForProvider, providerSmoothedRating } from "@/lib/reviews";
import { ReviewForm } from "@/components/ReviewForm";
import { ReviewList } from "@/components/ReviewList";
import { Tooltip } from "@/components/Tooltip";
import { StarIcon } from "@/components/Icons";

export async function generateMetadata({ params }: { params: Promise<{ provider: string }> }): Promise<Metadata> {
  const { provider: providerParam } = await params;
  const provider = providerParam as Provider;
  if (!(provider in PROVIDER_META)) return {};

  const name = PROVIDER_META[provider].displayName;
  const description = `Compare all ${name} VPS and dedicated server plans by real CPU benchmarks, RAM, disk, network, and price.`;
  return {
    title: name,
    description,
    openGraph: { title: name, description },
  };
}

export default async function ProviderPage({
  params,
  searchParams,
}: {
  params: Promise<{ provider: string }>;
  searchParams: Promise<{ workload?: string; currency?: string }>;
}) {
  const { provider: providerParam } = await params;
  const { workload: workloadParam, currency: currencyParam } = await searchParams;
  const provider = providerParam as Provider;
  if (!(provider in PROVIDER_META)) notFound();

  const workload: BenchmarkMetric = workloadParam === "single" ? "single" : "multi";
  const currency: DisplayCurrency = SUPPORTED_DISPLAY_CURRENCIES.includes(currencyParam as DisplayCurrency)
    ? (currencyParam as DisplayCurrency)
    : "EUR";
  const offers = await getOfferFeed({ provider: [provider] }, workload, "price");
  if (offers.length === 0) notFound();

  const prices = offers.map((o) => o.priceMonthlyEur).filter((p): p is number => p != null);

  const session = await getSession();
  const reviews = await getReviewsForProvider(provider, session?.user.id);
  const verifiedCount = reviews.filter((r) => r.status === "verified").length;
  const rating = providerSmoothedRating(reviews);

  return (
    <main className="max-w-6xl mx-auto p-6 sm:p-10 w-full">
      <Link href="/" className="text-sm text-muted underline">
        ← all offers
      </Link>

      <div className="flex items-center gap-3 mt-4 mb-1">
        <ProviderLogo provider={provider} size={32} />
        <h1 className="font-display text-3xl font-bold">{PROVIDER_META[provider].displayName}</h1>
      </div>
      <p className="text-muted mb-8 flex flex-wrap items-center gap-x-1">
        <span>
          {offers.length} offers
          {prices.length > 0 &&
            ` · from ${formatPrice(Math.min(...prices), currency)} to ${formatPrice(Math.max(...prices), currency)}/mo`}
          {" · "}
        </span>
        <Tooltip
          text={
            verifiedCount > 0
              ? `Blended with 3 neutral (3/5) votes so ${verifiedCount} review${verifiedCount === 1 ? "" : "s"} can't swing this to an extreme`
              : "No verified reviews yet — shown as neutral (3/5) rather than blank"
          }
        >
          <span className="flex items-center gap-1 cursor-help">
            <StarIcon size={13} filled className="text-accent" />
            {rating}/5 rating {verifiedCount > 0 && `(${verifiedCount} review${verifiedCount === 1 ? "" : "s"})`}
          </span>
        </Tooltip>
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {offers.map((o) => (
          <OfferCard
            key={o.id}
            offer={o}
            score={o.score}
            multi={o.multi}
            single={o.single}
            avgRating={o.avgRating}
            reviewCount={o.reviewCount}
            currency={currency}
          />
        ))}
      </div>

      <div className="mt-10">
        <h2 className="font-display text-xl font-bold mb-3">reviews of {PROVIDER_META[provider].displayName}</h2>
        <div className="mb-4">
          <ReviewForm provider={provider} />
        </div>
        <ReviewList reviews={reviews} viewerUserId={session?.user.id} />
      </div>
    </main>
  );
}
