"use client";

import { useEffect, useRef, useState } from "react";

const SIZES = {
  sm: { box: "h-8 w-8", text: "text-[10px]", px: 32, chars: 3 },
  lg: { box: "h-11 w-11", text: "text-xs", px: 44, chars: 4 },
} as const;

/**
 * Circular token logo. `src` must already be validated (lib/logos.ts); when it
 * is null, or the image fails to load, the token's initials are shown instead.
 */
export function TokenLogo({
  src,
  symbol,
  size = "sm",
}: {
  src: string | null;
  symbol: string;
  size?: keyof typeof SIZES;
}) {
  const s = SIZES[size];
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // An image can fail before hydration, when onError isn't attached yet.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  const ring = "shrink-0 rounded-full ring-1 ring-white/10";

  if (!src || failed) {
    return (
      <span
        data-logo="fallback"
        className={`flex items-center justify-center bg-gradient-to-br from-zinc-700 to-zinc-800 font-semibold text-zinc-200 ${ring} ${s.box} ${s.text}`}
      >
        {symbol.slice(0, s.chars).toUpperCase()}
      </span>
    );
  }

  return (
    // A plain <img> loads directly from CoinGecko's image CDN (long-lived
    // browser caching) without using Vercel's metered image optimization.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src={src}
      alt=""
      aria-hidden
      data-logo="image"
      width={s.px}
      height={s.px}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setFailed(true)}
      className={`bg-zinc-800 object-cover ${ring} ${s.box}`}
    />
  );
}
