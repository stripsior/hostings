"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronDownIcon, CheckIcon } from "./Icons";

export function MultiSelectDropdown({
  name,
  icon,
  allLabel,
  singularLabel,
  pluralLabel,
  searchPlaceholder,
  options,
}: {
  name: string;
  icon: React.ReactNode;
  allLabel: string;
  singularLabel: string;
  pluralLabel: string;
  searchPlaceholder: string;
  options: { value: string; label: string; icon?: React.ReactNode }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState("");

  const selected = searchParams.get(name)?.split(",").filter(Boolean) ?? [];

  const filteredOptions = useMemo(
    () => options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase())),
    [options, query]
  );

  function setSelection(next: string[]) {
    const sp = new URLSearchParams(searchParams.toString());
    if (next.length === 0) sp.delete(name);
    else sp.set(name, next.join(","));
    router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
  }

  function toggle(value: string) {
    setSelection(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  }

  const currentLabel =
    selected.length === 0
      ? allLabel
      : selected.length === 1
        ? (options.find((o) => o.value === selected[0])?.label ?? selected[0])
        : `${selected.length} ${pluralLabel}`;
  const currentIcon = selected.length === 1 ? options.find((o) => o.value === selected[0])?.icon : undefined;

  return (
    <details name="filters" className="relative group">
      <summary className="list-none flex items-center gap-2 cursor-pointer select-none bg-background border border-border rounded-lg px-3 py-1.5 text-sm hover:border-foreground/40 transition-colors [&::-webkit-details-marker]:hidden">
        <span className="text-muted">{icon}</span>
        {currentIcon}
        <span className="truncate max-w-[10rem]">{currentLabel}</span>
        <ChevronDownIcon className="text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="absolute z-20 mt-1 min-w-full w-64 rounded-lg border border-border bg-surface shadow-xl flex flex-col overflow-hidden">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={searchPlaceholder}
          className="m-2 rounded-md border border-border bg-background px-2 py-1.5 text-sm outline-none focus:border-accent/60"
        />
        <div className="max-h-60 overflow-auto py-1 border-t border-border">
          {filteredOptions.length === 0 ? (
            <div className="px-3 py-2 text-sm text-muted">no matches</div>
          ) : (
            filteredOptions.map((o) => (
              <label key={o.value} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-white/5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.includes(o.value)}
                  onChange={() => toggle(o.value)}
                  className="sr-only peer"
                />
                <span className="flex items-center justify-center w-4 h-4 shrink-0 rounded border border-border peer-checked:bg-accent peer-checked:border-accent text-background transition-colors">
                  {selected.includes(o.value) && <CheckIcon size={11} />}
                </span>
                {o.icon}
                <span className="truncate">{o.label}</span>
              </label>
            ))
          )}
        </div>
        {selected.length > 0 && (
          <button
            type="button"
            onClick={() => setSelection([])}
            className="text-xs text-muted hover:text-foreground px-3 py-2 border-t border-border text-left"
          >
            clear {selected.length === 1 ? singularLabel : pluralLabel}
          </button>
        )}
      </div>
    </details>
  );
}
