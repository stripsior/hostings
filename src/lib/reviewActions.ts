"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "./auth";
import { createOrUpdateReview, RateLimitError } from "./reviews";
import { getOfferById } from "./db";
import { notifyNewReview } from "./discordWebhook";
import type { Provider } from "./types";

export async function submitReview(formData: FormData): Promise<{ error?: string }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { error: "sign in required" };

  const rating = Number(formData.get("rating"));
  const body = String(formData.get("body") ?? "").trim() || undefined;
  const offerId = formData.get("offerId");
  const provider = formData.get("provider");
  const anonymous = formData.get("anonymous") === "on";
  const path = String(formData.get("path") ?? "/");

  const offerIdNum = offerId ? Number(offerId) : undefined;
  const providerStr = provider ? String(provider) : undefined;

  try {
    await createOrUpdateReview({
      userId: session.user.id,
      offerId: offerIdNum,
      provider: providerStr,
      rating,
      body,
      anonymous,
    });
  } catch (err) {
    return { error: err instanceof RateLimitError ? err.message : "could not submit review" };
  }

  revalidatePath(path);

  const offer = offerIdNum ? await getOfferById(offerIdNum) : undefined;
  notifyNewReview({
    userName: session.user.name,
    anonymous,
    rating,
    body,
    offer: offer ? { id: offer.id, name: offer.name, provider: offer.provider } : undefined,
    provider: providerStr as Provider | undefined,
  });

  return {};
}
