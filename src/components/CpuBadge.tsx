import { cpuBrand } from "@/lib/cpuBrand";
import { CpuLogo } from "./CpuLogo";
import { Tooltip } from "./Tooltip";

export function CpuBadge({ cpuModel }: { cpuModel?: string | null }) {
  const brand = cpuBrand(cpuModel);
  if (brand === "unknown") {
    return (
      <Tooltip text="CPU model not published">
        <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-neutral-800 text-neutral-500 text-[10px] shrink-0 cursor-help">
          ?
        </span>
      </Tooltip>
    );
  }
  return (
    <Tooltip text={cpuModel ?? ""}>
      <span className="cursor-help">
        <CpuLogo brand={brand} size={16} />
      </span>
    </Tooltip>
  );
}
