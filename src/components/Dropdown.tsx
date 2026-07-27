import { ChevronDownIcon } from "./Icons";
import type { ReactNode } from "react";

// ponytail: native <details>/<summary> gives us open/close + outside-click-to-close
// for free — no client component, no JS state, options are plain links so filtering
// is still just a page navigation like the rest of the filter bar.
export function Dropdown({
  icon,
  currentLabel,
  currentIcon,
  options,
  name,
}: {
  icon: ReactNode;
  currentLabel: string;
  currentIcon?: ReactNode;
  options: { href: string; label: string; icon?: ReactNode; active: boolean }[];
  /** shared across a group of Dropdowns so the browser keeps only one open at a time */
  name?: string;
}) {
  return (
    <details name={name} className="relative group">
      <summary className="list-none flex items-center gap-2 cursor-pointer select-none bg-background border border-border rounded-lg px-3 py-1.5 text-sm hover:border-foreground/40 transition-colors [&::-webkit-details-marker]:hidden">
        <span className="text-muted">{icon}</span>
        {currentIcon}
        <span className="truncate max-w-[10rem]">{currentLabel}</span>
        <ChevronDownIcon className="text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="absolute z-20 mt-1 min-w-full w-56 max-h-72 overflow-auto rounded-lg border border-border bg-surface shadow-xl py-1">
        {options.map((o) => (
          <a
            key={o.href}
            href={o.href}
            className={`flex items-center gap-2 px-3 py-2 text-sm truncate hover:bg-white/5 ${
              o.active ? "text-accent" : "text-foreground"
            }`}
          >
            {o.icon}
            {o.label}
          </a>
        ))}
      </div>
    </details>
  );
}
