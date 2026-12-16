import { safeLogo, type TokenLogoImage } from "./logos";

/**
 * Turns CoinGecko responses into watchlist rows. Pure (no fetching) so it can
 * be tested against recorded API responses. Missing values stay null and the
 * UI shows "—": nothing is estimated or filled in.
 */

/** GET /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools */
export type MultiTokensResponse = {
  data?: {
    id: string;
    attributes: {
      address: string;
      name: string | null;
      symbol: string | null;
      coingecko_coin_id: string | null;
      image_url?: string | null;
      price_usd: string | null;
      /** Also returned; read by the token comparison (lib/compare-data.ts). */
      volume_usd?: { h24?: string | null };
      total_reserve_in_usd?: string | null;
      market_cap_usd?: string | null;
      fdv_usd?: string | null;
    };
    relationships?: {
      top_pools?: { data?: { id: string; type: string }[] | null };
    };
  }[];
  included?: {
    id: string;
    type: string;
    attributes: {
      name?: string;
      price_change_percentage?: { h24?: string | null };
    };
    relationships?: {
      base_token?: { data?: { id: string } | null };
    };
  }[];
};

/** GET /simple/price?ids=...&vs_currencies=usd&include_24hr_change=true */
export type CoinMarketResponse = Record<string, { usd?: number; usd_24h_change?: number | null }>;

export type WatchlistChange = {
  value: number;
  /** "market": CoinGecko's 24h change for a listed coin. "pool": the token's top DEX pool. */
  source: "market" | "pool";
  poolName?: string;
};

export type WatchlistToken = {
  address: string;
  name: string;
  symbol: string;
  coingeckoId: string | null;
  logo: TokenLogoImage | null;
  /** CoinGecko's on-chain USD price (the same figure as the token page). */
  priceUsd: number | null;
  change24h: WatchlistChange | null;
};

export type WatchlistData = {
  tokens: WatchlistToken[];
  /** Requested addresses CoinGecko returned nothing for. */
  missing: string[];
  /** True if listed tokens exist but CoinGecko's market data couldn't be loaded. */
  marketChangeUnavailable: boolean;
  fetchedAt: number;
};

function toNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** CoinGecko ids of the listed tokens in a multi-token response. */
export function listedCoinIds(multi: MultiTokensResponse): string[] {
  const ids = (multi.data ?? [])
    .map((t) => t.attributes.coingecko_coin_id)
    .filter((id): id is string => typeof id === "string" && /^[a-z0-9-]{1,100}$/.test(id));
  return [...new Set(ids)].sort();
}

export function buildWatchlistData(
  requested: string[],
  multi: MultiTokensResponse,
  market: CoinMarketResponse | null,
  fetchedAt: number,
): WatchlistData {
  const pools = new Map(
    (multi.included ?? []).filter((i) => i.type === "pool").map((p) => [p.id, p]),
  );
  const requestedSet = new Set(requested);

  const tokens: WatchlistToken[] = [];
  for (const t of multi.data ?? []) {
    const a = t.attributes;
    if (!requestedSet.has(a.address)) continue;
    const coingeckoId = a.coingecko_coin_id ?? null;

    let change24h: WatchlistChange | null = null;
    const marketChange = coingeckoId ? toNumber(market?.[coingeckoId]?.usd_24h_change) : null;
    if (marketChange !== null) {
      change24h = { value: marketChange, source: "market" };
    } else {
      // A pool's 24h change describes its base token, so it is only used
      // when this token is the base token of its top pool.
      const poolId = t.relationships?.top_pools?.data?.[0]?.id;
      const pool = poolId ? pools.get(poolId) : undefined;
      const poolChange = toNumber(pool?.attributes.price_change_percentage?.h24);
      if (pool && pool.relationships?.base_token?.data?.id === t.id && poolChange !== null) {
        change24h = { value: poolChange, source: "pool", poolName: pool.attributes.name };
      }
    }

    tokens.push({
      address: a.address,
      name: a.name ?? a.symbol ?? "Unknown token",
      symbol: a.symbol ?? "?",
      coingeckoId,
      logo: safeLogo(a.image_url, Boolean(coingeckoId)),
      priceUsd: toNumber(a.price_usd),
      change24h,
    });
  }

  const found = new Set(tokens.map((t) => t.address));
  return {
    tokens,
    missing: requested.filter((addr) => !found.has(addr)),
    marketChangeUnavailable: market === null && tokens.some((t) => t.coingeckoId),
    fetchedAt,
  };
}
