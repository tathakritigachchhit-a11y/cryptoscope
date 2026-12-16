import "server-only";
import { cacheLife } from "next/cache";
import { buildCompareData, type CompareData } from "./compare-data";
import { safeLogo, type TokenLogoImage } from "./logos";
import {
  isCoinGeckoId,
  isPriceRange,
  parseMarketChart,
  rangeDays,
  type MarketChartResponse,
  type PriceHistory,
  type PriceRange,
} from "./price-history";
import {
  buildWatchlistData,
  listedCoinIds,
  type CoinMarketResponse,
  type MultiTokensResponse,
  type WatchlistData,
} from "./watchlist-data";

/**
 * Minimal server-only client for CoinGecko's free Demo API.
 *
 * - The key is read from COINGECKO_API_KEY on the server and sent in the
 *   `x-cg-demo-api-key` header. It is never returned, logged or sent to the
 *   browser (the `server-only` import makes the build fail if this file is
 *   ever imported from a Client Component).
 * - Responses are cached for ~60s ("use cache" + cacheLife) so page views and
 *   refreshes don't spend API quota. CoinGecko's own CDN caches for 30–60s,
 *   so a shorter cache would not return fresher data anyway.
 * - Cached functions return a CoinGeckoResult instead of throwing: errors
 *   thrown inside "use cache" lose their type and message in production, so
 *   the UI could not tell a rate limit from a missing key. Failures are cached
 *   only briefly (ERROR_CACHE) so they clear quickly once the cause is fixed.
 */

const BASE_URL = "https://api.coingecko.com/api/v3";

/** ~1 minute server cache. expire < 5 min keeps it out of the static build. */
const MARKET_CACHE = { stale: 30, revalidate: 60, expire: 120 } as const;

/** Failures are cached ~10s: long enough to avoid hammering a rate-limited
 *  API, short enough that the next refresh soon retries. */
const ERROR_CACHE = { stale: 0, revalidate: 10, expire: 30 } as const;

export type CoinGeckoErrorCode =
  | "missing_key" // COINGECKO_API_KEY not set on the server
  | "unauthorized" // key rejected (401/403)
  | "rate_limited" // 429
  | "not_found" // 404, e.g. unknown token address
  | "unavailable" // network error, timeout or 5xx
  | "bad_response"; // other 4xx or an unexpected response body

export type CoinGeckoResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: CoinGeckoErrorCode };

/** Internal only: never crosses a "use cache" boundary (see settle()). */
class CoinGeckoError extends Error {
  constructor(public readonly code: CoinGeckoErrorCode) {
    super(code);
    this.name = "CoinGeckoError";
  }
}

/**
 * Runs `work` inside the caller's "use cache" scope and converts the outcome
 * to a serializable result, choosing the cache lifetime by outcome.
 */
async function settle<T>(
  work: () => Promise<T>,
  lifetime: { stale: number; revalidate: number; expire: number },
): Promise<CoinGeckoResult<T>> {
  try {
    const data = await work();
    cacheLife(lifetime);
    return { ok: true, data };
  } catch (error) {
    cacheLife(ERROR_CACHE);
    if (error instanceof CoinGeckoError) return { ok: false, code: error.code };
    // Unexpected (e.g. response shape changed). Log the error type only.
    console.error(
      `[coingecko] unexpected ${error instanceof Error ? error.name : typeof error}`,
    );
    return { ok: false, code: "bad_response" };
  }
}

/** Maps an HTTP status to an error code. Exported for tests. */
export function statusToErrorCode(status: number): CoinGeckoErrorCode {
  if (status === 429) return "rate_limited";
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 404) return "not_found";
  if (status >= 500) return "unavailable";
  return "bad_response";
}

/** `logLabel` replaces the path in error logs (e.g. to keep a user's watchlist out of logs). */
async function cgFetch<T>(path: string, logLabel: string = path.split("?")[0]): Promise<T> {
  const apiKey = process.env.COINGECKO_API_KEY;
  if (!apiKey) {
    console.error("[coingecko] API key is not configured");
    throw new CoinGeckoError("missing_key");
  }

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      headers: { accept: "application/json", "x-cg-demo-api-key": apiKey },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    console.error(`[coingecko] ${logLabel} -> network error or timeout`);
    throw new CoinGeckoError("unavailable");
  }

  if (!res.ok) {
    // Log only the path and status — never headers, the query or the key.
    console.error(`[coingecko] ${logLabel} -> HTTP ${res.status}`);
    throw new CoinGeckoError(statusToErrorCode(res.status));
  }

  try {
    return (await res.json()) as T;
  } catch {
    throw new CoinGeckoError("bad_response");
  }
}

/* ------------------------------------------------------------------ */
/* SOL price                                                           */
/* ------------------------------------------------------------------ */

export type SolPrice = {
  usd: number;
  change24h: number | null;
  marketCapUsd: number | null;
  volume24hUsd: number | null;
  /** Unix seconds, as reported by CoinGecko */
  lastUpdatedAt: number | null;
  /** Unix ms when this server fetched the data */
  fetchedAt: number;
};

type SimplePriceResponse = {
  solana?: {
    usd?: number;
    usd_24h_change?: number;
    usd_market_cap?: number;
    usd_24h_vol?: number;
    last_updated_at?: number;
  };
};

export async function getSolPrice(): Promise<CoinGeckoResult<SolPrice>> {
  "use cache";
  return settle(fetchSolPrice, MARKET_CACHE);
}

async function fetchSolPrice(): Promise<SolPrice> {
  const data = await cgFetch<SimplePriceResponse>(
    "/simple/price?ids=solana&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true&include_last_updated_at=true",
  );
  const sol = data.solana;
  if (typeof sol?.usd !== "number") {
    throw new CoinGeckoError("bad_response");
  }

  return {
    usd: sol.usd,
    change24h: sol.usd_24h_change ?? null,
    marketCapUsd: sol.usd_market_cap ?? null,
    volume24hUsd: sol.usd_24h_vol ?? null,
    lastUpdatedAt: sol.last_updated_at ?? null,
    fetchedAt: Date.now(),
  };
}

/* ------------------------------------------------------------------ */
/* Trending Solana pools (GeckoTerminal on-chain data)                 */
/* ------------------------------------------------------------------ */

export type TrendingPool = {
  id: string;
  address: string;
  name: string;
  baseSymbol: string;
  baseName: string;
  /** Validated logo and its source, or null (UI shows initials). */
  baseLogo: TokenLogoImage | null;
  quoteSymbol: string;
  dexName: string;
  priceUsd: number | null;
  change24h: number | null;
  volume24hUsd: number | null;
  liquidityUsd: number | null;
};

type Relationship = { data?: { id: string; type: string } | null };

type TrendingPoolsResponse = {
  data: {
    id: string;
    attributes: {
      address: string;
      name: string;
      base_token_price_usd: string | null;
      reserve_in_usd: string | null;
      volume_usd?: { h24?: string | null };
      price_change_percentage?: { h24?: string | null };
    };
    relationships: {
      base_token?: Relationship;
      quote_token?: Relationship;
      dex?: Relationship;
    };
  }[];
  included?: {
    id: string;
    type: string;
    attributes: {
      name?: string;
      symbol?: string;
      image_url?: string | null;
      coingecko_coin_id?: string | null;
    };
  }[];
};

function toNumber(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export async function getTrendingSolanaPools(
  limit = 10,
): Promise<CoinGeckoResult<{ pools: TrendingPool[]; fetchedAt: number }>> {
  "use cache";
  return settle(() => fetchTrendingSolanaPools(limit), MARKET_CACHE);
}

async function fetchTrendingSolanaPools(
  limit: number,
): Promise<{ pools: TrendingPool[]; fetchedAt: number }> {
  const res = await cgFetch<TrendingPoolsResponse>(
    "/onchain/networks/solana/trending_pools?include=base_token,quote_token,dex&page=1",
  );

  const included = new Map(
    (res.included ?? []).map((item) => [`${item.type}:${item.id}`, item]),
  );
  const lookup = (rel: Relationship | undefined) =>
    rel?.data ? included.get(`${rel.data.type}:${rel.data.id}`) : undefined;

  const pools = res.data.slice(0, limit).map((pool): TrendingPool => {
    const a = pool.attributes;
    const base = lookup(pool.relationships.base_token);
    const quote = lookup(pool.relationships.quote_token);
    const dex = lookup(pool.relationships.dex);
    const [nameBase = "?", nameQuote = "?"] = a.name.split(" / ");

    return {
      id: pool.id,
      address: a.address,
      name: a.name,
      baseSymbol: base?.attributes.symbol ?? nameBase,
      baseName: base?.attributes.name ?? nameBase,
      baseLogo: safeLogo(base?.attributes.image_url, Boolean(base?.attributes.coingecko_coin_id)),
      quoteSymbol: quote?.attributes.symbol ?? nameQuote,
      dexName: dex?.attributes.name ?? pool.relationships.dex?.data?.id ?? "—",
      priceUsd: toNumber(a.base_token_price_usd),
      change24h: toNumber(a.price_change_percentage?.h24),
      volume24hUsd: toNumber(a.volume_usd?.h24),
      liquidityUsd: toNumber(a.reserve_in_usd),
    };
  });

  return { pools, fetchedAt: Date.now() };
}

/* ------------------------------------------------------------------ */
/* Token search (GeckoTerminal pool search, grouped by token)          */
/* ------------------------------------------------------------------ */

/** Search results change slowly; cache each normalized query for ~5 min. */
const SEARCH_CACHE = { stale: 60, revalidate: 300, expire: 600 } as const;
const SEARCH_RESULT_LIMIT = 10;

export type TokenSearchResult = {
  address: string;
  symbol: string;
  name: string;
  /** Set only for tokens listed on CoinGecko; look-alike tokens have none. */
  coingeckoId: string | null;
  /** Validated logo and its source, or null (UI shows initials). */
  logo: TokenLogoImage | null;
  /** Price, 24h change and liquidity come from the token's top pool (see below). */
  priceUsd: number | null;
  /** Only available when the token is the pool's base token. */
  change24h: number | null;
  topPool: {
    address: string;
    name: string;
    dexName: string;
    liquidityUsd: number | null;
  };
  /** Number of pools in this response that contain the token. */
  poolCount: number;
};

type SearchPoolsResponse = {
  data: {
    id: string;
    attributes: {
      address: string;
      name: string;
      base_token_price_usd: string | null;
      quote_token_price_usd: string | null;
      reserve_in_usd: string | null;
      price_change_percentage?: { h24?: string | null };
      volume_usd?: { h24?: string | null };
    };
    relationships: {
      base_token?: Relationship;
      quote_token?: Relationship;
      dex?: Relationship;
    };
  }[];
  included?: {
    id: string;
    type: string;
    attributes: {
      name?: string;
      symbol?: string;
      address?: string;
      coingecko_coin_id?: string | null;
      image_url?: string | null;
    };
  }[];
};

/**
 * Searches Solana tokens by name, symbol or mint address.
 *
 * CoinGecko's on-chain search returns *pools*, so the same token appears many
 * times. We group by token, keep tokens that actually match the query (as the
 * base or quote token), and take price data from each token's most reliable
 * pool: the deepest pool against another CoinGecko-listed token, else the
 * deepest pool overall. CoinGecko-listed tokens are listed first; unlisted ones are often
 * look-alikes and are labelled as such in the UI.
 *
 * `query` must already be normalized (see lib/search.ts) so equivalent
 * searches share one cache entry.
 */
export async function searchSolanaTokens(
  query: string,
): Promise<CoinGeckoResult<{ results: TokenSearchResult[]; fetchedAt: number }>> {
  "use cache";
  return settle(() => fetchSearchSolanaTokens(query), SEARCH_CACHE);
}

async function fetchSearchSolanaTokens(
  query: string,
): Promise<{ results: TokenSearchResult[]; fetchedAt: number }> {
  const res = await cgFetch<SearchPoolsResponse>(
    `/onchain/search/pools?query=${encodeURIComponent(query)}&network=solana&include=base_token,quote_token,dex&page=1`,
  );

  const included = new Map(
    (res.included ?? []).map((item) => [`${item.type}:${item.id}`, item]),
  );
  const lookup = (rel: Relationship | undefined) =>
    rel?.data ? included.get(`${rel.data.type}:${rel.data.id}`) : undefined;

  const matches = (token: { symbol?: string; name?: string; address?: string }) =>
    (token.symbol ?? "").toLowerCase().includes(query) ||
    (token.name ?? "").toLowerCase().includes(query) ||
    (token.address ?? "").toLowerCase() === query;

  // Insertion order of the Map keeps CoinGecko's relevance order.
  const byToken = new Map<string, TokenSearchResult>();
  /**
   * Rank of the best pool seen so far, per token address. Pools whose other
   * token is also CoinGecko-listed rank above all others, so a real token's
   * figures don't come from a pool against a look-alike token (those often
   * report huge, unrealistic liquidity). Within each group, deeper wins.
   */
  const rank = new Map<string, [number, number]>();
  const better = (a: [number, number], b: [number, number] | undefined) =>
    !b || a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);

  for (const pool of res.data) {
    const a = pool.attributes;
    const liquidity = toNumber(a.reserve_in_usd);
    const dex = lookup(pool.relationships.dex);
    const baseToken = lookup(pool.relationships.base_token);
    const quoteToken = lookup(pool.relationships.quote_token);
    const sides = [
      {
        token: baseToken,
        other: quoteToken,
        price: toNumber(a.base_token_price_usd),
        change: toNumber(a.price_change_percentage?.h24),
      },
      {
        token: quoteToken,
        other: baseToken,
        price: toNumber(a.quote_token_price_usd),
        change: null, // pool price change refers to the base token
      },
    ];

    for (const { token, other, price, change } of sides) {
      const t = token?.attributes;
      if (!t?.address || !matches(t)) continue;

      const existing = byToken.get(t.address);
      const candidate = {
        priceUsd: price,
        change24h: change,
        topPool: {
          address: a.address,
          name: a.name,
          dexName: dex?.attributes.name ?? pool.relationships.dex?.data?.id ?? "—",
          liquidityUsd: liquidity,
        },
      };
      const candidateRank: [number, number] = [
        other?.attributes.coingecko_coin_id ? 1 : 0,
        liquidity ?? -1,
      ];

      if (!existing) {
        byToken.set(t.address, {
          address: t.address,
          symbol: t.symbol ?? "?",
          name: t.name ?? t.symbol ?? "Unknown",
          coingeckoId: t.coingecko_coin_id ?? null,
          logo: safeLogo(t.image_url, Boolean(t.coingecko_coin_id)),
          poolCount: 1,
          ...candidate,
        });
        rank.set(t.address, candidateRank);
      } else {
        existing.poolCount += 1;
        if (better(candidateRank, rank.get(t.address))) {
          Object.assign(existing, candidate);
          rank.set(t.address, candidateRank);
        }
      }
    }
  }

  const all = [...byToken.values()];
  const results = [
    ...all.filter((t) => t.coingeckoId),
    ...all.filter((t) => !t.coingeckoId),
  ].slice(0, SEARCH_RESULT_LIMIT);

  return { results, fetchedAt: Date.now() };
}

/* ------------------------------------------------------------------ */
/* Token details (GeckoTerminal token + its pools)                     */
/* ------------------------------------------------------------------ */

const TOKEN_POOL_LIMIT = 10;

export type TokenPool = {
  address: string;
  name: string;
  dexName: string;
  /** Whether the token is the pool's base or quote token. */
  side: "base" | "quote";
  pairedWith: { symbol: string; listed: boolean };
  /** This token's USD price in this pool. */
  priceUsd: number | null;
  /** GeckoTerminal's pool change refers to the base token, so null on the quote side. */
  change24h: number | null;
  volume24hUsd: number | null;
  liquidityUsd: number | null;
};

export type TokenDetails = {
  address: string;
  name: string;
  symbol: string;
  /** Set only for tokens listed on CoinGecko. */
  coingeckoId: string | null;
  /** Validated logo and its source, or null (UI shows initials). */
  logo: TokenLogoImage | null;
  priceUsd: number | null;
  /** 24h volume across all of the token's pools. */
  volume24hUsd: number | null;
  /** Liquidity across all of the token's pools, as reported. */
  totalLiquidityUsd: number | null;
  /** As reported by CoinGecko; null when not reported (common for unlisted tokens). */
  marketCapUsd: number | null;
  /** Price x total supply on Solana. */
  fdvUsd: number | null;
  /** From the top-ranked pool where the token is the base token, if any. */
  change24h: { value: number; poolName: string; dexName: string } | null;
  /** Up to 10 pools: paired with a CoinGecko-listed token first, then by liquidity. */
  pools: TokenPool[];
  /** Number of pools in the API response (the 20 most-traded in 24h at most). */
  poolsInResponse: number;
  fetchedAt: number;
};

type TokenInfoResponse = {
  data: {
    attributes: {
      address: string;
      name: string | null;
      symbol: string | null;
      coingecko_coin_id: string | null;
      image_url?: string | null;
      price_usd: string | null;
      fdv_usd: string | null;
      market_cap_usd: string | null;
      total_reserve_in_usd: string | null;
      volume_usd?: { h24?: string | null };
    };
  };
};

/** Same JSON:API shape as pool search. */
type TokenPoolsResponse = SearchPoolsResponse;

/**
 * Token details by mint address. Two requests in parallel, cached together
 * for ~1 minute. An unknown address returns { ok: false, code: "not_found" }.
 * `address` must already be validated with isSolanaAddress().
 */
export async function getTokenDetails(
  address: string,
): Promise<CoinGeckoResult<TokenDetails>> {
  "use cache";
  return settle(() => fetchTokenDetails(address), MARKET_CACHE);
}

async function fetchTokenDetails(address: string): Promise<TokenDetails> {
  const encoded = encodeURIComponent(address);
  const [info, poolsRes] = await Promise.all([
    cgFetch<TokenInfoResponse>(`/onchain/networks/solana/tokens/${encoded}`),
    cgFetch<TokenPoolsResponse>(
      // Sorted by 24h volume: the default sort surfaces pools against
      // look-alike tokens with huge claimed liquidity but little real trading
      // (for USDC, 19 of 20 pools); by volume, 18 of 20 are real pairs.
      `/onchain/networks/solana/tokens/${encoded}/pools?include=base_token,quote_token,dex&page=1&sort=h24_volume_usd_desc`,
    ),
  ]);

  const t = info.data.attributes;

  const included = new Map(
    (poolsRes.included ?? []).map((item) => [`${item.type}:${item.id}`, item]),
  );
  const lookup = (rel: Relationship | undefined) =>
    rel?.data ? included.get(`${rel.data.type}:${rel.data.id}`) : undefined;

  const allPools = poolsRes.data.flatMap((pool): TokenPool[] => {
    const a = pool.attributes;
    const base = lookup(pool.relationships.base_token)?.attributes;
    const quote = lookup(pool.relationships.quote_token)?.attributes;
    const dex = lookup(pool.relationships.dex);
    const side = base?.address === t.address ? "base" : quote?.address === t.address ? "quote" : null;
    if (!side) return []; // pool doesn't actually contain this token
    const other = side === "base" ? quote : base;

    return [
      {
        address: a.address,
        name: a.name,
        dexName: dex?.attributes.name ?? pool.relationships.dex?.data?.id ?? "—",
        side,
        pairedWith: { symbol: other?.symbol ?? "?", listed: Boolean(other?.coingecko_coin_id) },
        priceUsd: toNumber(side === "base" ? a.base_token_price_usd : a.quote_token_price_usd),
        change24h: side === "base" ? toNumber(a.price_change_percentage?.h24) : null,
        volume24hUsd: toNumber(a.volume_usd?.h24),
        liquidityUsd: toNumber(a.reserve_in_usd),
      },
    ];
  });

  // Pools against look-alike tokens often report huge, unrealistic liquidity,
  // so pools paired with a CoinGecko-listed token rank first.
  allPools.sort(
    (x, y) =>
      Number(y.pairedWith.listed) - Number(x.pairedWith.listed) ||
      (y.liquidityUsd ?? -1) - (x.liquidityUsd ?? -1),
  );

  const changePool = allPools.find((p) => p.side === "base" && p.change24h !== null);

  return {
    address: t.address,
    name: t.name ?? t.symbol ?? "Unknown token",
    symbol: t.symbol ?? "?",
    coingeckoId: t.coingecko_coin_id ?? null,
    logo: safeLogo(t.image_url, Boolean(t.coingecko_coin_id)),
    priceUsd: toNumber(t.price_usd),
    volume24hUsd: toNumber(t.volume_usd?.h24),
    totalLiquidityUsd: toNumber(t.total_reserve_in_usd),
    marketCapUsd: toNumber(t.market_cap_usd),
    fdvUsd: toNumber(t.fdv_usd),
    change24h: changePool
      ? { value: changePool.change24h!, poolName: changePool.name, dexName: changePool.dexName }
      : null,
    pools: allPools.slice(0, TOKEN_POOL_LIMIT),
    poolsInResponse: poolsRes.data.length,
    fetchedAt: Date.now(),
  };
}

/* ------------------------------------------------------------------ */
/* Watchlist                                                           */
/* ------------------------------------------------------------------ */

/**
 * Prices for a watchlist in at most two requests, cached together for ~1
 * minute per set of addresses:
 * 1. one multi-token request (up to 30 addresses) for price, logo, listing
 *    status and each token's top pool;
 * 2. only if some tokens are listed on CoinGecko, one /simple/price request
 *    for their 24h change. If it fails, the list still loads; listed tokens
 *    then fall back to their top pool's change, or "—".
 * `addresses` must be validated, de-duplicated and sorted (parseAddressParam).
 */
export async function getWatchlistTokens(
  addresses: string[],
): Promise<CoinGeckoResult<WatchlistData>> {
  "use cache";
  const result = await settle(() => fetchWatchlistTokens(addresses), MARKET_CACHE);
  // Partly failed: keep it briefly so the 24h change is retried soon.
  // (With several cacheLife calls, Next.js uses the shortest.)
  if (result.ok && result.data.marketChangeUnavailable) cacheLife(ERROR_CACHE);
  return result;
}

async function fetchWatchlistTokens(addresses: string[]): Promise<WatchlistData> {
  const { multi, market } = await fetchMultiTokensWithMarket(addresses);
  return buildWatchlistData(addresses, multi, market, Date.now());
}

/**
 * The two requests shared by the watchlist and the comparison: one
 * multi-token request, then /simple/price for the listed tokens only. If the
 * second fails, `market` is null and the tokens still load.
 */
async function fetchMultiTokensWithMarket(
  addresses: string[],
): Promise<{ multi: MultiTokensResponse; market: CoinMarketResponse | null }> {
  const multi = await cgFetch<MultiTokensResponse>(
    `/onchain/networks/solana/tokens/multi/${addresses.map(encodeURIComponent).join(",")}?include=top_pools`,
    `/onchain/networks/solana/tokens/multi (${addresses.length} tokens)`,
  );
  if (!Array.isArray(multi.data)) throw new CoinGeckoError("bad_response");

  const ids = listedCoinIds(multi);
  let market: CoinMarketResponse | null = null;
  if (ids.length) {
    try {
      market = await cgFetch<CoinMarketResponse>(
        `/simple/price?ids=${ids.join(",")}&vs_currencies=usd&include_24hr_change=true`,
      );
    } catch (error) {
      if (!(error instanceof CoinGeckoError)) throw error;
      market = null; // prices still show; see marketChangeUnavailable
    }
  }
  return { multi, market };
}

/* ------------------------------------------------------------------ */
/* Token comparison                                                    */
/* ------------------------------------------------------------------ */

/**
 * Figures for 1–4 tokens (see lib/compare.ts), in the same two requests as the
 * watchlist, cached together for ~1 minute per set of addresses. `addresses`
 * must be validated, de-duplicated and sorted, so the same set in any order
 * shares one cache entry; the page puts the columns back in the user's order.
 */
export async function getCompareTokens(
  addresses: string[],
): Promise<CoinGeckoResult<CompareData>> {
  "use cache";
  const result = await settle(async () => {
    const { multi, market } = await fetchMultiTokensWithMarket(addresses);
    return buildCompareData(addresses, multi, market, Date.now());
  }, MARKET_CACHE);
  // Partly failed: keep it briefly so the 24h change is retried soon.
  if (result.ok && result.data.marketChangeUnavailable) cacheLife(ERROR_CACHE);
  return result;
}

/* ------------------------------------------------------------------ */
/* Price history (token page chart)                                    */
/* ------------------------------------------------------------------ */

/** ~5 minutes per coin and range. CoinGecko's own data is 5-minutely at best. */
const HISTORY_CACHE = { stale: 60, revalidate: 300, expire: 600 } as const;

/** A mint's CoinGecko listing changes rarely: ~1 hour. */
const COIN_ID_CACHE = { stale: 300, revalidate: 3600, expire: 7200 } as const;

/**
 * USD price history from `/coins/{id}/market_chart` (Demo plan: 5-minute
 * points for 24H, hourly for 7D–90D). `coinId` must be the CoinGecko id
 * CoinGecko itself reports for the mint (TokenDetails.coingeckoId or
 * getCoinIdForMint), never one typed by a user. An empty `points` array
 * means CoinGecko has no prices for that range.
 */
export async function getPriceHistory(
  coinId: string,
  range: PriceRange,
): Promise<CoinGeckoResult<PriceHistory>> {
  "use cache";
  return settle(() => fetchPriceHistory(coinId, range), HISTORY_CACHE);
}

async function fetchPriceHistory(coinId: string, range: PriceRange): Promise<PriceHistory> {
  if (!isCoinGeckoId(coinId) || !isPriceRange(range)) throw new CoinGeckoError("bad_response");
  const raw = await cgFetch<MarketChartResponse>(
    `/coins/${coinId}/market_chart?vs_currency=usd&days=${rangeDays(range)}`,
    `/coins/{id}/market_chart (${range})`,
  );
  const points = parseMarketChart(raw);
  if (points === null) throw new CoinGeckoError("bad_response");
  return { range, points, fetchedAt: Date.now() };
}

/**
 * The CoinGecko id for a Solana mint (null if the token isn't listed), as
 * reported by CoinGecko's on-chain token endpoint. Used by
 * /api/price-history so the browser only ever sends a mint address.
 * `address` must already be validated with isSolanaAddress().
 */
export async function getCoinIdForMint(address: string): Promise<CoinGeckoResult<string | null>> {
  "use cache";
  return settle(async () => {
    const info = await cgFetch<TokenInfoResponse>(
      `/onchain/networks/solana/tokens/${encodeURIComponent(address)}`,
    );
    const id = info?.data?.attributes?.coingecko_coin_id ?? null;
    return isCoinGeckoId(id) ? id : null;
  }, COIN_ID_CACHE);
}
