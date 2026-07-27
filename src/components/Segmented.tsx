import type { ReactNode } from "react";

export function Segmented({
  options,
  active,
}: {
  options: { key: string; href: string; label: string; title?: string; icon?: ReactNode }[];
  active: string;
}) {
  return (
    <div className="inline-flex rounded-lg border border-border overflow-hidden text-sm">
      {options.map((o, i) => (
        <a
          key={o.key}
          href={o.href}
          title={o.title}
          className={`flex items-center gap-1.5 px-3 py-1.5 transition-colors ${
            active === o.key ? "bg-accent text-black" : "text-muted hover:text-foreground hover:bg-white/5"
          } ${i > 0 ? "border-l border-border" : ""}`}
        >
          {o.icon}
          {o.label}
        </a>
      ))}
    </div>
  );
}
