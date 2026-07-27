import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { runScrape } from "@/lib/scrape";

// Vercel Cron invokes this with GET and, when a project env var literally named
// CRON_SECRET is set, automatically attaches `Authorization: Bearer $CRON_SECRET` —
// no extra wiring needed beyond setting that env var and vercel.json's schedule.
export const maxDuration = 300; // Pro plan or higher — Hobby caps functions at 60s

export async function GET(req: Request) {
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const summary = await runScrape();
  revalidateTag("offers", "max");
  return NextResponse.json({ summary });
}
