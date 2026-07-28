import type { Provider } from "./types";

// ponytail: DDoS protection quality isn't a number you can scrape reliably — most providers
// either don't publish a capacity figure or the figure is marketing rather than measured
// throughput. This is an explicit editorial ("staff") call, not derived data.
//
// Three things factor into the tier, in order of how much weight they actually get:
//   1. Capacity — the stated (or absent) mitigation figure, e.g. "17 Tbps". This is the only
//      axis we have hard, sourced numbers for (see each note below), so it does most of the
//      work in practice.
//   2. Configurability — whether the customer gets any say in how protection behaves (custom
//      filtering rules, whitelisting, a panel toggle for protection level/profiles) versus a
//      single always-on black-box filter with no customer-facing controls. Only bumps a tier
//      up when a provider explicitly advertises configurable/tunable protection (e.g. a named
//      "PREMIUM" profile implies tiers/options exist); otherwise treated as unknown, not bad.
//   3. Stability — whether protection holds up under real load without false-positive-blocking
//      legitimate traffic or adding noticeable latency. We have no first-hand incident data or
//      community reports for any of these providers, so this axis is currently NOT scored —
//      it's a placeholder for when real data (uptime reports, forum threads, our own testing)
//      becomes available. Treat every tier below as capacity+configurability only until then.
//
// Tier scale (capacity drives the base tier since it's the only axis with real numbers;
// configurability can nudge it up a notch; stability isn't scored yet — see above):
//   5 = large stated capacity (100+ Tbps) advertised per-plan, AND explicitly configurable/
//       tiered protection (named profiles, customer-facing rules or whitelisting)
//   4 = solid stated capacity (10-99 Tbps) advertised, typically with some configurability
//       signal (a named "premium"/tiered protection profile)
//   3 = protection included and (if a figure exists) unremarkable, no configurability signal —
//       a single always-on black-box filter as far as the pricing page shows
//   2 = protection present but minimal or vaguely worded (no capacity claim, no
//       configurability signal, just "DDoS protection included" boilerplate)
//   1 = no DDoS protection mentioned at all — capacity, configurability, and stability all
//       unknown, treat as unprotected until shown otherwise
// Revisit periodically — providers upgrade infrastructure and this goes stale. If you get real
// stability data on a provider, that's the one to actually move the tier on — capacity claims
// are easy to find and rarely change, stability is the axis we're blind on.
export const DDOS_RATINGS: Record<Provider, { tier: number; note: string }> = {
  pshost: {
    tier: 4,
    note: "Capacity: 200 Tbps Anti-DDoS Premium, stated on every plan. Configurability/stability: not evaluated.",
  },
  skillhost: {
    tier: 4,
    note:
      "Capacity: 17 Tbps site-wide. Configurability: dedicated tier explicitly labeled Anti-DDoS PREMIUM, implying tiered/configurable protection. Stability: not evaluated.",
  },
  ovh: {
    tier: 3,
    note:
      "Capacity: Anti-DDoS included by default, no figure published on the pricing page. Configurability/stability: not evaluated (OVHcloud does offer configurable game/VAC modes elsewhere, not surfaced on this page).",
  },
  datalix: {
    tier: 2,
    note: "Capacity: DDoS protection included (AS203446), no capacity figure published. Configurability/stability: not evaluated.",
  },
  mathost: {
    tier: 4,
    note:
      "Capacity: marketed as \"multi-terabit\" Anti-DDoS Premium, no exact figure published. Configurability: \"Premium\" naming implies tiering exists. Stability: not evaluated.",
  },
  misiu: {
    tier: 1,
    note: "No DDoS protection mentioned on the pricing page at all — capacity, configurability, and stability all unknown.",
  },
  vultr: {
    tier: 2,
    note: "Capacity: their own region API lists \"ddos_protection\" as an optional, region-dependent add-on rather than something bundled into base pricing — no figure published. Configurability/stability: not evaluated.",
  },
  hostinger: {
    tier: 3,
    note: "Capacity: DDoS protection is marketed as included on VPS plans, no capacity figure published. Configurability/stability: not evaluated.",
  },
  seohost: {
    tier: 1,
    note: "No DDoS protection mentioned on the VPS pricing page itself — capacity, configurability, and stability all unknown.",
  },
};
