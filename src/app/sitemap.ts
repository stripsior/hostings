import type { MetadataRoute } from "next";
import { getOffers } from "@/lib/db";
import { PROVIDER_META } from "@/lib/providerMeta";
import type { Provider } from "@/lib/types";

const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [offers, providers] = [await getOffers({}), Object.keys(PROVIDER_META) as Provider[]];

  return [
    { url: baseUrl, changeFrequency: "hourly", priority: 1 },
    ...providers.map((p) => ({ url: `${baseUrl}/provider/${p}`, changeFrequency: "daily" as const, priority: 0.7 })),
    ...offers.map((o) => ({
      url: `${baseUrl}/offer/${o.id}`,
      changeFrequency: "daily" as const,
      priority: 0.5,
      lastModified: new Date(o.scrapedAt),
    })),
  ];
}
