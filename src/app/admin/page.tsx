import Link from "next/link";
import { headers } from "next/headers";
import { listReviewsForAdmin } from "@/lib/reviews";
import { getOffers } from "@/lib/db";
import { auth } from "@/lib/auth";
import { StarIcon, UserIcon, ServerIcon, RefreshIcon, ArrowRightIcon } from "@/components/Icons";

function StatCard({
  label,
  value,
  icon: Icon,
  href,
  cta,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  href: string;
  cta: string;
  accent?: boolean;
}) {
  return (
    <Link
      href={href}
      className="rounded-lg border border-border bg-surface p-4 flex flex-col gap-3 hover:border-accent/60 transition-colors"
    >
      <div className="flex items-center justify-between">
        <Icon size={18} className={accent ? "text-accent" : "text-muted"} />
        {accent && <span className="w-2 h-2 rounded-full bg-accent" />}
      </div>
      <div>
        <div className="font-display text-3xl font-bold">{value}</div>
        <div className="text-xs text-muted">{label}</div>
      </div>
      <div className="mt-auto flex items-center gap-1 text-xs text-accent">
        {cta} <ArrowRightIcon size={12} />
      </div>
    </Link>
  );
}

export default async function AdminDashboard() {
  const [reviews, offers, userList] = await Promise.all([
    listReviewsForAdmin(),
    getOffers({}),
    auth.api.listUsers({ query: { limit: 1 }, headers: await headers() }),
  ]);
  const pending = reviews.filter((r) => r.status === "unverified");

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="reviews pending verification"
          value={pending.length}
          icon={StarIcon}
          href="/admin/reviews?status=unverified"
          cta="moderate"
          accent={pending.length > 0}
        />
        <StatCard label="total reviews" value={reviews.length} icon={StarIcon} href="/admin/reviews" cta="view all" />
        <StatCard label="registered users" value={userList.total} icon={UserIcon} href="/admin/users" cta="manage" />
        <StatCard label="offers tracked" value={offers.length} icon={ServerIcon} href="/admin/scrape" cta="rescrape" />
      </div>

      <Link
        href="/admin/scrape"
        className="rounded-lg border border-dashed border-border p-4 flex items-center gap-3 text-sm text-muted hover:border-accent/60 hover:text-foreground transition-colors"
      >
        <RefreshIcon size={16} />
        offers refresh automatically once a day via cron — trigger a run manually here
      </Link>
    </div>
  );
}
