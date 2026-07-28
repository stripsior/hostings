"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { OfferCard } from "./OfferCard";
import type { ScoredOffer, SortKey } from "@/lib/offersFeed";
import type { DisplayCurrency } from "@/lib/currency";

// page.tsx keys this by the filter querystring, so changing filters remounts it fresh
// instead of needing an effect to reconcile state when initialOffers changes
export function InfiniteOfferGrid({
  initialOffers,
  initialHasMore,
  query,
  sort,
  currency,
}: {
  initialOffers: ScoredOffer[];
  initialHasMore: boolean;
  query: Record<string, string | undefined>;
  sort: SortKey;
  currency: DisplayCurrency;
}) {
  const [offers, setOffers] = useState(initialOffers);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const countRef = useRef(initialOffers.length);

  const loadMore = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);

    const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v) as [string, string][]);
    qs.set("offset", String(countRef.current));
    const res = await fetch(`/api/offers?${qs.toString()}`);
    const data: { offers: ScoredOffer[]; hasMore: boolean } = await res.json();

    setOffers((prev) => [...prev, ...data.offers]);
    countRef.current += data.offers.length;
    setHasMore(data.hasMore);
    setLoading(false);
    loadingRef.current = false;
  }, [query]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMore();
      },
      { rootMargin: "800px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {offers.map((o, i) => (
          <OfferCard
            key={o.id}
            offer={o}
            score={sort === "specValue" ? o.specScore : o.score}
            multi={o.multi}
            single={o.single}
            avgRating={o.avgRating}
            reviewCount={o.reviewCount}
            bestValueRank={
              (sort === "value" || sort === "specValue") && i < 3 && (sort === "specValue" ? o.specScore : o.score)
                ? i + 1
                : undefined
            }
            currency={currency}
          />
        ))}
      </div>
      {hasMore && (
        <div ref={sentinelRef} className="flex justify-center py-8 text-sm text-muted">
          {loading ? "loading more…" : ""}
        </div>
      )}
    </>
  );
}
