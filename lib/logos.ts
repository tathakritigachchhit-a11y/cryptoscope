/**
 * Token logos come from the `image_url` field CoinGecko's on-chain API already
 * returns (no extra requests). Only logos hosted by CoinGecko's own coin
 * listings are used. Images on other hosts (e.g. self-submitted images for
 * unlisted tokens, which look-alike tokens use to copy real logos) are
 * ignored, and the UI falls back to the token's initials.
 *
 * The same host is the only remote image source allowed by the
 * Content-Security-Policy in next.config.ts.
 */
export const LOGO_HOST = "coin-images.coingecko.com";

export function safeLogoUrl(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 500) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (
    url.protocol !== "https:" ||
    url.hostname !== LOGO_HOST ||
    url.port !== "" ||
    url.username !== "" ||
    url.password !== "" ||
    !url.pathname.startsWith("/coins/images/") ||
    url.pathname.includes("missing")
  ) {
    return null;
  }
  return url.toString();
}
