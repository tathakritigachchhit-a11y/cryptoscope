/**
 * CryptoScope brand: the symbol from the provided logo
 * (public/brand/cryptoscope-logo.png, cropped without changes to
 * public/brand/cryptoscope-symbol.png) on a white tile, so its black strokes
 * stay visible on the dark theme, plus the wordmark as text.
 *
 * "Scope" uses a lighter tint of the logo's purple (#5800F8): the original
 * purple is too dark to read as text on this background (about 2.6:1 contrast);
 * #8C5CFF is about 4.8:1.
 */
export function BrandSymbol() {
  return (
    <span
      aria-hidden
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white p-[3px] shadow-[0_0_24px_-6px_rgba(140,92,255,0.55)] ring-1 ring-white/20"
    >
      {/* Local 192px PNG; a plain <img> keeps it out of image optimization. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/cryptoscope-symbol.png"
        alt=""
        width={30}
        height={30}
        decoding="async"
        draggable={false}
        data-brand="symbol"
        className="h-full w-full object-contain"
      />
    </span>
  );
}

export function BrandWordmark() {
  return (
    <>
      <span className="text-white">Crypto</span>
      <span className="text-[#8C5CFF]">Scope</span>
    </>
  );
}
