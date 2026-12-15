import "server-only";
import { cacheLife } from "next/cache";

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
  if (status >= 500) return "unavailable";
  return "bad_response";
}

async function cgFetch<T>(path: string): Promise<T> {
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
    console.error(`[coingecko] ${path.split("?")[0]} -> network error or timeout`);
    throw new CoinGeckoError("unavailable");
  }

  if (!res.ok) {
    // Log only the path and status — never headers, the query or the key.
    console.error(`[coingecko] ${path.split("?")[0]} -> HTTP ${res.status}`);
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
    attributes: { name?: string; symbol?: string };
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
