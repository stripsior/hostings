import Link from "next/link";
import { getSession } from "@/lib/admin";
import { getUserReviews } from "@/lib/reviews";
import { getOfferById } from "@/lib/db";
import { PROVIDER_META } from "@/lib/providerMeta";
import { SignInButton } from "@/components/SignInButton";
import type { Provider } from "@/lib/types";

export default async function AccountPage() {
  const session = await getSession();
  const reviews = session ? await getUserReviews(session.user.id) : [];
  const offerNames = new Map(
    await Promise.all(
      reviews
        .filter((r) => r.offerId != null)
        .map(async (r) => [r.offerId, (await getOfferById(r.offerId!))?.name] as const)
    )
  );

  return (
    <main className="max-w-md mx-auto p-6 sm:p-10 w-full flex flex-col items-center text-center gap-4 pt-24">
      <SignInButton />

      {session ? (
        <>
          {session.user.role === "admin" && (
            <Link href="/admin" className="text-accent underline text-sm">
              admin panel →
            </Link>
          )}

          <div className="w-full text-left mt-4">
            <h2 className="text-sm text-muted mb-2">your reviews</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-muted">you haven&apos;t left any reviews yet.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {reviews.map((r) => (
                  <div key={r.id} className="rounded-lg border border-border p-3 text-sm text-left">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">
                        {r.offerId
                          ? (offerNames.get(r.offerId) ?? `offer #${r.offerId}`)
                          : PROVIDER_META[r.provider as Provider]?.displayName ?? r.provider}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-yellow-950 text-yellow-300 border border-yellow-800">
                        {r.status}
                      </span>
                    </div>
                    <div className="text-muted">{r.rating}/5{r.body ? ` — ${r.body}` : ""}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <p className="text-muted text-sm">
          Sign in with Discord to leave ratings and reviews on hosting plans and providers.
        </p>
      )}

      <Link href="/" className="text-accent underline text-sm">
        ← back to offers
      </Link>
    </main>
  );
}
