// Circular flag icons from the circle-flags project (MIT), served via jsDelivr — no local assets.
export function FlagIcon({ code, size = 18 }: { code: string; size?: number }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny external circular svg, not worth next/image config
    <img
      src={`https://cdn.jsdelivr.net/gh/hatscripts/circle-flags/flags/${code}.svg`}
      alt=""
      width={size}
      height={size}
      className="rounded-full shrink-0"
    />
  );
}
