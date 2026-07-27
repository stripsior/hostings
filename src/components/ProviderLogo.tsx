import { PROVIDER_META, faviconUrl } from "@/lib/providerMeta";
import type { Provider } from "@/lib/types";

export function ProviderLogo({ provider, size = 20 }: { provider: Provider; size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- external favicon, not worth next/image config for a 20px icon
    <img
      src={faviconUrl(provider)}
      alt=""
      width={size}
      height={size}
      className="rounded-sm shrink-0"
    />
  );
}

export function ProviderName({ provider }: { provider: Provider }) {
  return <>{PROVIDER_META[provider].displayName}</>;
}
