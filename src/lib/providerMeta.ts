import type { Provider } from "./types";

export const PROVIDER_META: Record<Provider, { domain: string; displayName: string }> = {
  datalix: { domain: "datalix.eu", displayName: "datalix" },
  pshost: { domain: "pshost.pl", displayName: "pshost" },
  skillhost: { domain: "skillhost.pl", displayName: "skillhost" },
  mathost: { domain: "mathost.eu", displayName: "mathost" },
  ovh: { domain: "ovh.com", displayName: "ovh" },
  misiu: { domain: "b.misiu.space", displayName: "misiu" },
  vultr: { domain: "vultr.com", displayName: "vultr" },
  hostinger: { domain: "hostinger.com", displayName: "hostinger" },
  seohost: { domain: "seohost.pl", displayName: "seohost" },
};

export function faviconUrl(provider: Provider): string {
  return `https://www.google.com/s2/favicons?domain=${PROVIDER_META[provider].domain}&sz=64`;
}
