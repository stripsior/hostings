import { StarIcon, UserIcon } from "./Icons";
import type { Review } from "@/lib/reviews";

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5 text-accent">
      {[1, 2, 3, 4, 5].map((n) => (
        <StarIcon key={n} size={13} filled={n <= rating} className={n > rating ? "text-muted" : undefined} />
      ))}
    </div>
  );
}

export function ReviewList({ reviews, viewerUserId }: { reviews: Review[]; viewerUserId?: string }) {
  if (reviews.length === 0) {
    return <p className="text-sm text-muted">no reviews yet — be the first.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {reviews.map((r) => (
        <div key={r.id} className="rounded-lg border border-border p-3 text-sm">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-2 min-w-0">
              {r.userImage ? (
                // eslint-disable-next-line @next/next/no-img-element -- external discord avatar
                <img src={r.userImage} alt="" width={20} height={20} className="rounded-full shrink-0" />
              ) : (
                <div className="w-5 h-5 rounded-full bg-white/5 flex items-center justify-center shrink-0 text-muted">
                  <UserIcon size={11} />
                </div>
              )}
              <span className="font-medium truncate">{r.userName ?? "anonymous"}</span>
              <Stars rating={r.rating} />
            </div>
            {r.status !== "verified" && r.userId === viewerUserId && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-yellow-950 text-yellow-300 border border-yellow-800 shrink-0">
                {r.status === "rejected" ? "rejected" : "pending review"}
              </span>
            )}
          </div>
          {r.body && <p className="text-muted">{r.body}</p>}
        </div>
      ))}
    </div>
  );
}
