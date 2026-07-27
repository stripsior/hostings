"use client";

import { useActionState, useState } from "react";
import { useSession, signIn } from "@/lib/auth-client";
import { submitReview } from "@/lib/reviewActions";
import { StarIcon, UserIcon, CheckIcon } from "./Icons";

export function ReviewForm({ offerId, provider }: { offerId?: number; provider?: string }) {
  const { data: session, isPending } = useSession();
  const [anonymous, setAnonymous] = useState(false);
  const [state, formAction, submitting] = useActionState(
    async (_prev: { error?: string }, formData: FormData) => submitReview(formData),
    {}
  );

  if (isPending) return null;

  if (!session) {
    return (
      <button
        onClick={() => signIn.social({ provider: "discord" })}
        className="text-sm text-accent underline"
      >
        sign in with discord to leave a review
      </button>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-2 rounded-lg border border-border p-4">
      {offerId != null && <input type="hidden" name="offerId" value={offerId} />}
      {provider && <input type="hidden" name="provider" value={provider} />}
      <input type="hidden" name="path" value={typeof window !== "undefined" ? window.location.pathname : "/"} />

      <div className="flex items-center gap-2 text-sm text-muted">
        posting as{" "}
        {anonymous ? (
          <span className="flex items-center gap-1.5 text-foreground">
            <UserIcon size={16} /> anonymous
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-foreground">
            {session.user.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- external discord avatar
              <img src={session.user.image} alt="" width={16} height={16} className="rounded-full" />
            ) : (
              <UserIcon size={16} />
            )}
            {session.user.name}
          </span>
        )}
      </div>
      <label className="flex items-center gap-2 text-xs text-muted cursor-pointer group">
        <input
          type="checkbox"
          name="anonymous"
          checked={anonymous}
          onChange={(e) => setAnonymous(e.target.checked)}
          className="sr-only peer"
        />
        <span
          className="flex items-center justify-center w-4 h-4 shrink-0 rounded border border-border
                     peer-checked:bg-accent peer-checked:border-accent text-background
                     peer-focus-visible:ring-2 peer-focus-visible:ring-accent/50 transition-colors"
        >
          {anonymous && <CheckIcon size={11} />}
        </span>
        post anonymously (your name/avatar are hidden from other users; admins can still see who posted it)
      </label>

      <fieldset className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer text-muted has-[:checked]:text-accent">
            <input type="radio" name="rating" value={n} required className="sr-only" />
            <StarIcon size={18} filled />
          </label>
        ))}
      </fieldset>

      <textarea
        name="body"
        rows={3}
        placeholder="what's your experience with this? (optional)"
        className="rounded-md border border-border bg-transparent p-2 text-sm outline-none focus:border-accent/60"
      />

      {state.error && <p className="text-xs text-red-400">{state.error}</p>}

      <button
        type="submit"
        disabled={submitting}
        className="self-start rounded-md bg-accent px-3 py-1.5 text-sm text-background font-medium disabled:opacity-50"
      >
        {submitting ? "submitting…" : "submit review"}
      </button>
      <p className="text-[11px] text-muted">reviews are held for verification before they appear publicly.</p>
    </form>
  );
}
