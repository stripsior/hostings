export type CpuBrand = "intel" | "amd" | "unknown";

export function cpuBrand(cpuModel?: string | null): CpuBrand {
  if (!cpuModel) return "unknown";
  if (/intel|xeon|core i\d/i.test(cpuModel)) return "intel";
  if (/amd|ryzen|epyc/i.test(cpuModel)) return "amd";
  return "unknown";
}
