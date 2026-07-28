"use client";

import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { HomeIcon, UserIcon } from "./Icons";
import { FlagIcon } from "./FlagIcon";
import { SUPPORTED_DISPLAY_CURRENCIES, CURRENCY_STORAGE_KEY, type DisplayCurrency } from "@/lib/currency";
import { useSession } from "@/lib/auth-client";

// ponytail: "eu" is a git symlink in the circle-flags repo — jsDelivr serves the raw
// symlink text instead of resolving it, so we point at the real file name directly.
const CURRENCY_FLAG: Record<DisplayCurrency, string> = { EUR: "european_union", USD: "us", PLN: "pl" };

function hrefWith(pathname: string, searchParams: URLSearchParams, key: string, value: string, defaultValue: string) {
  const sp = new URLSearchParams(searchParams.toString());
  if (value === defaultValue) sp.delete(key);
  else sp.set(key, value);
  const qs = sp.toString();
  return `${pathname}${qs ? `?${qs}` : ""}`;
}

export function BottomBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currency = (searchParams.get("currency") as DisplayCurrency) ?? "EUR";
  const { data: session } = useSession();

  return (
    <nav className="fixed bottom-4 sm:bottom-6 inset-x-0 z-30 flex justify-center px-4">
      <div className="flex items-stretch gap-1 rounded-full border border-border bg-surface/95 backdrop-blur shadow-xl px-1.5 py-1.5 text-[11px]">
        <Link href="/" className="flex flex-col items-center gap-0.5 rounded-full px-4 py-1.5 text-muted hover:text-foreground hover:bg-white/5 transition-colors">
          <HomeIcon size={18} />
          home
        </Link>

        <details name="bottombar" className="relative group">
          <summary className="list-none flex flex-col items-center gap-0.5 rounded-full px-4 py-1.5 text-muted hover:text-foreground hover:bg-white/5 transition-colors cursor-pointer select-none [&::-webkit-details-marker]:hidden">
            <FlagIcon code={CURRENCY_FLAG[currency]} />
            {currency}
          </summary>
          <div className="absolute z-20 bottom-full mb-3 left-1/2 -translate-x-1/2 w-32 rounded-lg border border-border bg-surface shadow-xl py-1">
            {SUPPORTED_DISPLAY_CURRENCIES.map((c) => (
              <a
                key={c}
                href={hrefWith(pathname, searchParams, "currency", c, "EUR")}
                onClick={() => localStorage.setItem(CURRENCY_STORAGE_KEY, c)}
                className={`flex items-center gap-2 px-3 py-2 text-sm hover:bg-white/5 ${c === currency ? "text-accent" : "text-foreground"}`}
              >
                <FlagIcon code={CURRENCY_FLAG[c]} />
                {c}
              </a>
            ))}
          </div>
        </details>

        <Link href="/account" className="flex flex-col items-center gap-0.5 rounded-full px-4 py-1.5 text-muted hover:text-foreground hover:bg-white/5 transition-colors">
          {session?.user.image ? (
            // eslint-disable-next-line @next/next/no-img-element -- external discord avatar
            <img src={session.user.image} alt="" width={18} height={18} className="rounded-full" />
          ) : (
            <UserIcon size={18} />
          )}
          {session ? (session.user.name?.split(" ")[0]?.toLowerCase() ?? "account") : "account"}
        </Link>
      </div>
    </nav>
  );
}
