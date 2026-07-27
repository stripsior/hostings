"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HomeIcon, StarIcon, UserIcon, RefreshIcon } from "./Icons";

const LINKS = [
  { href: "/admin", label: "dashboard", icon: HomeIcon, exact: true },
  { href: "/admin/reviews", label: "reviews", icon: StarIcon, exact: false },
  { href: "/admin/users", label: "users", icon: UserIcon, exact: false },
  { href: "/admin/scrape", label: "scrape", icon: RefreshIcon, exact: false },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1 overflow-x-auto">
      {LINKS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm whitespace-nowrap transition-colors ${
              active ? "bg-accent text-background" : "text-muted hover:text-foreground hover:bg-white/5"
            }`}
          >
            <Icon size={14} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
