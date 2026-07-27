import type { CpuBrand } from "@/lib/cpuBrand";

// Real brand marks, downloaded from Wikimedia Commons into public/logos/
// (public domain / trademark-text logos, used here only to identify the CPU maker).
const LOGO_SRC: Partial<Record<CpuBrand, string>> = {
  intel: "/logos/intel.svg",
  amd: "/logos/amd.svg",
};

export function CpuLogo({ brand, size = 14 }: { brand: CpuBrand; size?: number }) {
  const src = LOGO_SRC[brand];
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static local svg, not worth next/image
    <img
      src={src}
      alt=""
      style={{ height: size, width: "auto" }}
      // AMD's mark is solid black with no transparent-friendly variant; invert it to white for our dark UI
      className={brand === "amd" ? "invert" : ""}
    />
  );
}
