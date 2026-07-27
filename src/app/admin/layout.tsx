import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { AdminNav } from "@/components/AdminNav";
import { ShieldIcon } from "@/components/Icons";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();

  return (
    <main className="max-w-4xl mx-auto p-6 sm:p-10 w-full">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8 pb-4 border-b border-border">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-accent">
            <ShieldIcon size={18} />
            <span className="font-display text-lg font-bold text-foreground">admin</span>
          </div>
          <AdminNav />
        </div>
        <Link href="/" className="text-sm text-muted hover:text-foreground">
          ← back to site
        </Link>
      </div>
      {children}
    </main>
  );
}
