"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { headers } from "next/headers";
import { auth } from "./auth";
import { requireAdmin } from "./admin";
import { setReviewStatus } from "./reviews";
import { runScrape } from "./scrape";

export async function approveReview(id: number) {
  await requireAdmin();
  await setReviewStatus(id, "verified");
  revalidateTag("offers", "max"); // approving changes an offer/provider's average rating
  revalidatePath("/admin/reviews");
}

export async function rejectReview(id: number) {
  await requireAdmin();
  await setReviewStatus(id, "rejected");
  revalidateTag("offers", "max");
  revalidatePath("/admin/reviews");
}

export async function triggerScrape() {
  await requireAdmin();
  const summary = await runScrape();
  revalidateTag("offers", "max");
  revalidatePath("/admin");
  return summary;
}

export async function setUserRole(userId: string, role: "admin" | "user") {
  await requireAdmin();
  await auth.api.setRole({ body: { userId, role }, headers: await headers() });
  revalidatePath("/admin/users");
}

export async function toggleBan(userId: string, banned: boolean) {
  await requireAdmin();
  if (banned) {
    await auth.api.banUser({ body: { userId }, headers: await headers() });
  } else {
    await auth.api.unbanUser({ body: { userId }, headers: await headers() });
  }
  revalidatePath("/admin/users");
}
