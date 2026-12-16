import type { CoinGeckoErrorCode } from "./coingecko";
import type { WatchlistData } from "./watchlist-data";

/**
 * Browser helper for current token prices from CryptoScope's own
 * /api/watchlist route: one request for up to 30 mint addresses, one
 * multi-token CoinGecko request on the server, cached ~1 minute there.
 * Only mint addresses are sent; the key never reaches the browser.
 */
export type TokenPricesResult = { ok: true; data: WatchlistData } | { ok: false; code: CoinGeckoErrorCode };

function isWatchlistData(value: unknown): value is WatchlistData {
  const d = value as WatchlistData | null;
  return Boolean(d && Array.isArray(d.tokens) && Array.isArray(d.missing) && typeof d.fetchedAt === "number");
}

const KNOWN: CoinGeckoErrorCode[] = ["missing_key", "unauthorized", "rate_limited", "not_found", "unavailable"];

/** `addresses` should be de-duplicated and sorted so equal sets share the server cache. */
export async function fetchTokenPrices(addresses: string[], signal: AbortSignal): Promise<TokenPricesResult> {
  let body: unknown;
  try {
    const res = await fetch(`/api/watchlist?addresses=${addresses.join(",")}`, { signal, cache: "no-store" });
    body = await res.json();
  } catch (error) {
    if (signal.aborted) throw error;
    return { ok: false, code: "unavailable" };
  }
  const b = body as { ok?: unknown; data?: unknown; code?: unknown };
  if (b?.ok === true && isWatchlistData(b.data)) return { ok: true, data: b.data };
  return { ok: false, code: KNOWN.includes(b?.code as CoinGeckoErrorCode) ? (b.code as CoinGeckoErrorCode) : "bad_response" };
}
