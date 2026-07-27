import { listReviewsForAdmin, type ReviewStatus } from "@/lib/reviews";
import { getOfferById } from "@/lib/db";
import { PROVIDER_META } from "@/lib/providerMeta";
import { approveReview, rejectReview } from "@/lib/adminActions";
import { UserIcon } from "@/components/Icons";
import type { Provider } from "@/lib/types";

export default async function AdminReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const filter = (["unverified", "verified", "rejected"] as const).includes(status as ReviewStatus)
    ? (status as ReviewStatus)
    : undefined;
  const reviews = await listReviewsForAdmin(filter);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-xl font-bold">reviews</h1>

      <div className="flex gap-2 text-sm">
        {(["unverified", "verified", "rejected", undefined] as const).map((s) => (
          <a
            key={s ?? "all"}
            href={s ? `/admin/reviews?status=${s}` : "/admin/reviews"}
            className={`px-2 py-1 rounded ${filter === s ? "bg-accent text-background" : "text-muted hover:text-foreground"}`}
          >
            {s ?? "all"}
          </a>
        ))}
      </div>

      {reviews.length === 0 ? (
        <p className="text-sm text-muted">nothing here.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {reviews.map((r) => (
            <div key={r.id} className="rounded-lg border border-border bg-surface p-3 text-sm flex items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                {r.userImage ? (
                  // eslint-disable-next-line @next/next/no-img-element -- external discord avatar
                  <img src={r.userImage} alt="" width={32} height={32} className="rounded-full shrink-0 mt-0.5" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center shrink-0 text-muted mt-0.5">
                    <UserIcon size={16} />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="font-medium">
                    {r.userName} — {r.rating}/5 on{" "}
                    {r.offerId != null ? <OfferLabel offerId={r.offerId} /> : PROVIDER_META[r.provider as Provider]?.displayName ?? r.provider}
                  </div>
                  {r.body && <p className="text-muted mt-1">{r.body}</p>}
                  <div className="text-[11px] text-muted mt-1 flex items-center gap-1.5 flex-wrap">
                    {r.status} · {new Date(r.createdAt).toLocaleString()}
                    {r.anonymous && (
                      <span className="px-1.5 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800">
                        posted anonymously
                      </span>
                    )}
                    {r.discordId && (
                      <span className="px-1.5 py-0.5 rounded bg-white/5 border border-border font-mono">
                        discord:{r.discordId}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                {r.status !== "verified" && (
                  <form action={approveReview.bind(null, r.id)}>
                    <button className="text-xs px-2 py-1 rounded bg-green-950 text-green-300 border border-green-800">
                      approve
                    </button>
                  </form>
                )}
                {r.status !== "rejected" && (
                  <form action={rejectReview.bind(null, r.id)}>
                    <button className="text-xs px-2 py-1 rounded bg-red-950 text-red-300 border border-red-800">
                      reject
                    </button>
                  </form>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

async function OfferLabel({ offerId }: { offerId: number }) {
  const offer = await getOfferById(offerId);
  return <>{offer?.name ?? `offer #${offerId}`}</>;
}
