import { NextResponse } from "next/server";
import { getOfferFeed, PAGE_SIZE, type SortKey } from "@/lib/offersFeed";
import type { BenchmarkMetric } from "@/lib/db";
import type { Category } from "@/lib/types";
import type { CpuBrand } from "@/lib/cpuBrand";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") as Category | null;
  const provider = searchParams.get("provider")?.split(",").filter(Boolean);
  const location = searchParams.get("location")?.split(",").filter(Boolean);
  const sortParam = searchParams.get("sort");
  const sort: SortKey =
    sortParam === "value" || sortParam === "specValue" || sortParam === "rating" ? sortParam : "price";
  const workload: BenchmarkMetric = searchParams.get("workload") === "single" ? "single" : "multi";
  const cpuBrandParam = searchParams.get("cpuBrand");
  const cpuBrand = cpuBrandParam === "intel" || cpuBrandParam === "amd" ? (cpuBrandParam as CpuBrand) : undefined;
  const offset = Math.max(0, Number(searchParams.get("offset") ?? "0") || 0);

  const feed = await getOfferFeed(
    { category: category ?? undefined, provider, location },
    workload,
    sort,
    cpuBrand
  );
  const offers = feed.slice(offset, offset + PAGE_SIZE);
  return NextResponse.json({ offers, hasMore: offset + PAGE_SIZE < feed.length });
}
