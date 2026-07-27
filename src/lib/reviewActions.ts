"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "./auth";
import { createOrUpdateReview, RateLimitError } from "./reviews";

export async function submitReview(formData: FormData): Promise<{ error?: string }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: "sign in required" };

  const rating = Number(formData.get("rating"));
  const body = String(formData.get("body") ?? "").trim() || undefined;
  const offerId = formData.get("offerId");
  const provider = formData.get("provider");
  const anonymous = formData.get("anonymous") === "on";
  const path = String(formData.get("path") ?? "/");

  try {
    await createOrUpdateReview({
      userId: session.user.id,
      offerId: offerId ? Number(offerId) : undefined,
      provider: provider ? String(provider) : undefined,
      rating,
      body,
      anonymous,
    });
  } catch (err) {
    return { error: err instanceof RateLimitError ? err.message : "could not submit review" };
  }

  revalidatePath(path);
  return {};
}
