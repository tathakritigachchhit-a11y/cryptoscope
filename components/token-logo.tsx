"use client";

import { useEffect, useRef, useState } from "react";
import type { TokenLogoImage } from "@/lib/logos";

const SIZES = {
  sm: { box: "h-8 w-8", text: "text-[10px]", px: 32, chars: 3, badge: "h-3.5 w-3.5 text-[9px]" },
  md: { box: "h-9 w-9", text: "text-[11px]", px: 36, chars: 3, badge: "h-4 w-4 text-[10px]" },
  lg: { box: "h-12 w-12", text: "text-sm", px: 48, chars: 4, badge: "h-[18px] w-[18px] text-[11px]" },
} as const;

export const COMMUNITY_LOGO_LABEL =
  "Community-supplied image (GeckoTerminal), not verified by CoinGecko";

/**
 * Circular token logo. `logo` must come from safeLogo() (lib/logos.ts); when
 * it is null, or the image fails to load, the token's initials are shown.
 * CoinGecko logos look like before; community-supplied images get an amber
 * ring and "!" badge so they never pass for an official logo.
 */
export function TokenLogo({
  logo,
  symbol,
  size = "sm",
}: {
  logo: TokenLogoImage | null;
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

  if (!logo || failed) {
    return (
      <span
        data-logo="fallback"
        className={`flex shrink-0 items-center justify-center rounded-full bg-raised font-semibold text-zinc-300 ring-1 ring-line ${s.box} ${s.text}`}
      >
        {symbol.slice(0, s.chars).toUpperCase()}
      </span>
    );
  }

  const community = logo.source === "community";

  return (
    <span
      data-logo="image"
      data-logo-source={logo.source}
      title={community ? COMMUNITY_LOGO_LABEL : "Logo from CoinGecko"}
      className={`relative inline-flex shrink-0 ${s.box}`}
    >
      {/* A plain <img> loads directly from the image CDN (long-lived browser
          caching) without using Vercel's metered image optimization. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={logo.url}
        alt=""
        aria-hidden
        width={s.px}
        height={s.px}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        draggable={false}
        onError={() => setFailed(true)}
        className={`rounded-full bg-zinc-800 object-cover ${s.box} ${
          community ? "ring-2 ring-amber-400/80" : "ring-1 ring-white/10"
        }`}
      />
      {community ? (
        <>
          <span
            aria-hidden
            className={`absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full bg-amber-400 font-bold leading-none text-black ring-2 ring-surface ${s.badge}`}
          >
            !
          </span>
          <span className="sr-only">Unverified community image</span>
        </>
      ) : null}
    </span>
  );
}

/** One-line key explaining the amber community-image marker. */
export function CommunityLogoNote() {
  return (
    <p className="flex items-start gap-2 text-xs leading-relaxed text-zinc-500">
      <span
        aria-hidden
        className="mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[10px] font-bold leading-none text-black"
      >
        !
      </span>
      <span>
        Amber-ringed logos are community-supplied images from GeckoTerminal. They are
        not verified, and look-alike tokens often copy real logos.
      </span>
    </p>
  );
}
