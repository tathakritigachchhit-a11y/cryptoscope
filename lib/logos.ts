/**
 * Token logos come from the `image_url` field CoinGecko's on-chain API already
 * returns (no extra requests). Two hosts are accepted, and they mean different
 * things:
 *
 * - coin-images.coingecko.com: the logo of a coin listed on CoinGecko. Shown as
 *   a CoinGecko logo only when the token itself is listed (has a CoinGecko id).
 * - assets.geckoterminal.com: an image submitted for the token on
 *   GeckoTerminal by its project or community. Nobody verifies it, and
 *   look-alike tokens use it to copy real logos, so the UI always marks it as
 *   community-supplied and unverified.
 *
 * Anything else is dropped and the UI shows the token's initials. These two
 * hosts are also the only remote image sources the Content-Security-Policy in
 * next.config.ts allows.
 */
export const COINGECKO_LOGO_HOST = "coin-images.coingecko.com";
export const COMMUNITY_LOGO_HOST = "assets.geckoterminal.com";

export type LogoSource = "coingecko" | "community";

export interface TokenLogoImage {
  url: string;
  source: LogoSource;
}

const COMMUNITY_PATH = /^\/[a-z0-9]{16,64}$/;

/**
 * Validates a raw `image_url` and labels where it comes from. `listed` is
 * whether the token has a CoinGecko id; only then can an image count as a
 * CoinGecko logo.
 */
export function safeLogo(
  raw: string | null | undefined,
  listed: boolean,
): TokenLogoImage | null {
  if (!raw || raw.length > 500) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (
    url.protocol !== "https:" ||
    url.port !== "" ||
    url.username !== "" ||
    url.password !== "" ||
    url.pathname.includes("missing")
  ) {
    return null;
  }

  if (url.hostname === COINGECKO_LOGO_HOST && url.pathname.startsWith("/coins/images/")) {
    // A CoinGecko image on a token that isn't listed can't be confirmed as
    // that token's logo, so it doesn't get the CoinGecko label.
    return { url: url.toString(), source: listed ? "coingecko" : "community" };
  }
  if (url.hostname === COMMUNITY_LOGO_HOST && COMMUNITY_PATH.test(url.pathname) && !url.search) {
    return { url: url.toString(), source: "community" };
  }
  return null;
}
