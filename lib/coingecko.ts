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
 */

const BASE_URL = "https://api.coingecko.com/api/v3";

/** ~1 minute server cache. expire < 5 min keeps it out of the static build. */
const MARKET_CACHE = { stale: 30, revalidate: 60, expire: 120 } as const;

export class CoinGeckoError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "CoinGeckoError";
  }
}

async function cgFetch<T>(path: string): Promise<T> {
  const apiKey = process.env.COINGECKO_API_KEY;
  if (!apiKey) {
    throw new CoinGeckoError(
      "CoinGecko API key is not configured (COINGECKO_API_KEY).",
    );
  }

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      headers: { accept: "application/json", "x-cg-demo-api-key": apiKey },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new CoinGeckoError("Could not reach the CoinGecko API.");
  }

  if (!res.ok) {
    const message =
      res.status === 429
        ? "CoinGecko rate limit reached. Please try again in a minute."
        : res.status === 401 || res.status === 403
          ? "CoinGecko rejected the API key."
          : `CoinGecko request failed (HTTP ${res.status}).`;
    // Log only the path and status — never headers or the key.
    console.error(`[coingecko] ${path.split("?")[0]} -> HTTP ${res.status}`);
    throw new CoinGeckoError(message, res.status);
  }

  return (await res.json()) as T;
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

export async function getSolPrice(): Promise<SolPrice> {
  "use cache";
  cacheLife(MARKET_CACHE);

  const data = await cgFetch<SimplePriceResponse>(
    "/simple/price?ids=solana&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true&include_last_updated_at=true",
  );
  const sol = data.solana;
  if (typeof sol?.usd !== "number") {
    throw new CoinGeckoError("CoinGecko returned no SOL price.");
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
): Promise<{ pools: TrendingPool[]; fetchedAt: number }> {
  "use cache";
  cacheLife(MARKET_CACHE);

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
