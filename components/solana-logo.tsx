"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Official Solana logo, self-hosted from Solana Labs' token list
 * (public/brand/solana-logo.png, unchanged). If it fails to load, the previous
 * gradient "SOL" badge is shown instead.
 */
export function SolanaLogo() {
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // The image can fail before hydration, when onError isn't attached yet.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, []);

  if (failed) {
    return (
      <span
        data-logo="fallback"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#9945FF] to-[#14F195] text-xs font-bold text-black"
      >
        SOL
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src="/brand/solana-logo.png"
      alt="Solana logo"
      width={32}
      height={32}
      decoding="async"
      draggable={false}
      data-logo="solana"
      onError={() => setFailed(true)}
      className="h-8 w-8 shrink-0 rounded-full bg-black ring-1 ring-white/15"
    />
  );
}
