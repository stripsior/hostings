import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { getCachedBenchmark, cacheBenchmark, type BenchmarkMetric } from "./db";

const execFileAsync = promisify(execFile);
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

// cpu-monkey.com's per-CPU benchmark-list slug for each metric (taken from their own nav links)
const CATEGORY_SLUG: Record<BenchmarkMetric, string> = {
  multi: "benchmark_passmark", // PassMark CPU-Mark (multithread)
  single: "geekbench_6_single_core", // Geekbench 6 Single-Core
};

// ponytail: cpu-monkey.com sits behind Cloudflare, which 403s Bun/Node's fetch() by TLS
// fingerprint regardless of headers — curl passes fine, so shell out for just this request
async function fetchHtml(url: string): Promise<string> {
  const { stdout } = await execFileAsync("curl", ["-s", "-L", "--max-time", "15", "-A", USER_AGENT, url]);
  return stdout;
}

function slugify(cpuModel: string): string {
  return cpuModel
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

// normalize provider-specific naming quirks before slugifying
function normalizeModel(cpuModel: string): string {
  let m = cpuModel
    .replace(/^\d+x\s*/i, "") // "2x Intel Xeon..." -> dual-socket prefix, benchmark is per-chip
    .replace(/\/\d.*$/, "") // "Ryzen 9 5950X/5900X" -> take the first one listed
    .replace(/\b(\d{4})v(\d)\b/i, "E5-$1 v$2"); // "2630v4" -> "E5-2630 v4" (Xeon E5 shorthand)

  // cpu-monkey slugs always include the vendor; some scrapers drop it (e.g. "Xeon Gold 6150")
  if (!/^(intel|amd)\b/i.test(m)) {
    if (/xeon/i.test(m)) m = `Intel ${m}`;
    else if (/ryzen|epyc/i.test(m)) m = `AMD ${m}`;
  }
  return m;
}

async function fetchBenchmarkScore(cpuModel: string, metric: BenchmarkMetric): Promise<number | null> {
  const slug = slugify(normalizeModel(cpuModel));
  const html = await fetchHtml(
    `https://www.cpu-monkey.com/en/benchmark-${slug}-${CATEGORY_SLUG[metric]}`
  );

  const href = `cpu-${slug}`;
  const linkIdx = html.lastIndexOf(`href="${href}"><b>`);
  if (linkIdx === -1) return null;

  const chunk = html.slice(linkIdx, linkIdx + 500);
  const scoreMatch = chunk.match(/benchmarkbar_active"[^>]*>(\d+)</);
  return scoreMatch ? parseInt(scoreMatch[1], 10) : null;
}

// looks up (and caches, indefinitely — benchmark scores for released CPUs don't change)
// a CPU's benchmark score, scraped from cpu-monkey.com. Older server CPUs (pre-2020ish
// Xeons) often have no modern Geekbench 6 result — "single" legitimately returns null there.
export async function getBenchmarkScore(cpuModel: string, metric: BenchmarkMetric): Promise<number | null> {
  const cached = await getCachedBenchmark(cpuModel, metric);
  if (cached !== undefined) return cached;

  let score: number | null = null;
  try {
    score = await fetchBenchmarkScore(cpuModel, metric);
  } catch (err) {
    console.warn(`[cpuBenchmark] ${metric} lookup failed for "${cpuModel}":`, err);
  }
  await cacheBenchmark(cpuModel, metric, score);
  return score;
}
