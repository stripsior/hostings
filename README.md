# Hosting Compare

Scrapes hosting provider pricing pages, stores normalized offers in SQLite, and
ranks them by price and a value-for-money score. Scope is VPS and dedicated
servers only — shared/cloud/domain offerings are out of scope and not scraped.

## Setup

```bash
bun install
bun run scrape   # populates data/offers.db
bun dev          # http://localhost:3000
```

## Providers

| Provider | Status |
|---|---|
| datalix.eu | scraped (VPS, dedicated) — static HTML |
| skillhost.pl | scraped (VPS, VDS, dedicated, GPU) — static HTML |
| mathost.eu | scraped (VPS) — static HTML |
| ovh.com | scraped (VPS) — headless browser, pricing is client-rendered. Bare-metal dedicated servers not included: no plan data present even after full render, their pricing widget loads through a mechanism a plain page fetch doesn't trigger |
| pshost.pl | scraped (VPS — both the RAM-sized general tier and the GAME-tuned tier) — headless browser, pricing is client-rendered across two tabs |
| misiu.space | scraped (VPS, Amsterdam/NL line) — static HTML |
| hetzner.com | not implemented — pricing loads through a JS calculator widget, not just a client render; would need to drive its UI interactions |

To add a new provider, write a `Scraper` in `src/scrapers/<name>.ts` (see
`datalix.ts` for a static-HTML example or `ovh.ts` for a headless-browser one)
and register it in `src/scripts/scrape.ts`.

### Headless-browser scraping

`ovh.ts` and `pshost.ts` use `browser.ts`'s `fetchRenderedHtml()`, which shells
out to `render.mjs` (plain Node, not bun — see below) to load the page in a
real Chrome and return the post-JS HTML. Pass a `waitForSelector` (a Playwright
selector, e.g. `"text=zł"`) when a page shows loading skeletons before its
real content — plain `domcontentloaded` isn't enough there.

For tabbed pricing tables where only the active tab's cards exist in the DOM
(switching tabs replaces the markup rather than just revealing hidden content
— pshost.pl's RAM/GAME tabs work this way), use `fetchRenderedHtmlTabs(url,
waitForSelector, clickText)` instead: it captures the default tab, clicks the
element matching `clickText`, and captures again, returning both snapshots.

Two sandbox-specific workarounds baked into this path:
- Bun's WebSocket client can't complete Playwright's CDP handshake
  (`connectOverCDP` hangs), so the actual browser driving happens in
  `render.mjs`, run via plain `node`, not bun.
- Playwright's own version-matched Chromium download is slow in this
  environment, so it launches the system's installed Chrome
  (`C:/Program Files/Google/Chrome/Application/chrome.exe`) instead, connecting
  over CDP via `--remote-debugging-port` rather than Playwright's default pipe.

## Data model

Offers are stored in one flat SQLite table (`src/lib/db.ts`) with common
comparable fields (price, CPU, RAM, disk) plus a `specsJson` blob for
category-specific extras. Prices are normalized to EUR/month via a static
rate table in `db.ts` — update `EUR_RATES` if it drifts.

## CPU benchmarks

Cores alone aren't comparable across CPU generations or workload types, so
`scrape.ts` looks up each distinct `cpuModel` on cpu-monkey.com for two
metrics — PassMark CPU-Mark (multithread throughput) and Geekbench 6
Single-Core (per-thread speed, matters for latency-sensitive apps like
Minecraft/game servers) — caching both in `cpu_benchmarks` (scores don't
change, so lookups never expire). The UI has a multi-thread/single-thread
toggle that reweights the value score accordingly (`src/lib/score.ts`),
falling back to a flat `cores*3` guess for CPUs with no benchmark match.
cpu-monkey sits behind Cloudflare, which blocks Bun/Node's `fetch()` by TLS
fingerprint regardless of headers, so `cpuBenchmark.ts` shells out to `curl`
for those requests.

## Network speed, traffic, and DDoS protection

- **Network speed** (`networkSpeedMbps`) and **traffic** (`bandwidthTb`/`unmetered`) are parsed
  from each provider's spec text where it's actually present per-plan (`parseNetworkSpeedMbps`
  in `scrapers/types.ts`); they're left `null` rather than guessed where a provider doesn't
  list it per-card (e.g. skillhost's VPS/VDS grid never shows uplink speed, only their
  dedicated-server page does).
- **DDoS protection quality** (`antiDdosTier`, 1-5) is explicitly *not* scraped — most providers
  either don't publish a capacity figure or the figure is marketing rather than measured
  throughput. It's a manual editorial call in `src/lib/ddosRating.ts`, applied per-provider at
  upsert time. Revisit it periodically; update the tier/note there directly, it isn't derived
  from anything else in the codebase.

  The tier is meant to weigh three things — **capacity** (stated mitigation Tbps, or the lack of
  one), **configurability** (does the customer get any real control — custom rules, whitelisting,
  a protection-profile toggle — or is it a single black-box always-on filter), and **stability**
  (does it hold up under real attacks without false-positive-blocking legitimate traffic or
  adding latency). In practice only capacity is backed by real, sourced numbers right now;
  configurability only nudges a tier when a provider explicitly advertises tiered/configurable
  protection, and stability isn't scored at all yet — we have no incident data or community
  reports for any of these providers. See the per-provider notes in `ddosRating.ts` for what's
  actually known vs. assumed on each axis.

All three (network, traffic, DDoS) feed into the value score (`src/lib/score.ts`) as
multipliers on the whole score, not flat point deltas — a flat bonus/penalty gets drowned out
on very cheap plans (score = weight/price, and price can be a couple euros), so a weak DDoS
tier or a tight traffic cap has to shrink the *whole* score proportionally to actually move a
bargain-priced but poorly-protected plan down the ranking. They're shown directly in the UI's
Network column so the scoring isn't a black box.

## Re-scraping

Run `bun run scrape` again (e.g. on a cron) to refresh prices; it upserts by
`(provider, category, name)`.
