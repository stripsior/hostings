// pure-CSS hover tooltip — no JS/state needed, group/tooltip scopes independently per instance
export function Tooltip({
  text,
  children,
  className = "",
}: {
  text: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={`relative inline-flex group/tooltip ${className}`}>
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute z-30 bottom-full left-1/2 -translate-x-1/2 mb-2 w-max max-w-[220px]
                   rounded-md border border-border bg-surface px-2.5 py-1.5 text-[11px] leading-snug text-foreground
                   shadow-xl opacity-0 scale-95 origin-bottom transition-all duration-100
                   group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100"
      >
        {text}
      </span>
    </span>
  );
}
