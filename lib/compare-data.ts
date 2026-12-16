import {
  buildWatchlistData,
  type CoinMarketResponse,
  type MultiTokensResponse,
  type WatchlistToken,
} from "./watchlist-data";

/**
 * Turns CoinGecko responses into comparison columns. Pure (no fetching) so it
 * can be tested against recorded API responses.
 *
 * Name, symbol, logo, listing status, price and 24h change are built exactly
 * as for the watchlist (buildWatchlistData), so a token shows the same figures
 * on both pages. Volume, liquidity, market cap and FDV come from the same
 * multi-token response: the fields the token page shows. Missing values stay
 * null and the UI shows "—": nothing is estimated or filled in.
 */

export type CompareToken = WatchlistToken & {
  /** 24h volume across all of the token's pools. */
  volume24hUsd: number | null;
  /** Liquidity across all of the token's pools, as reported. */
  liquidityUsd: number | null;
  /** As reported by CoinGecko; often not reported for unlisted tokens. */
  marketCapUsd: number | null;
  /** Price x total supply on Solana. */
  fdvUsd: number | null;
};

export type CompareData = {
  /** In the order requested. */
  tokens: CompareToken[];
  /** Requested addresses CoinGecko returned nothing for. */
  missing: string[];
  /** True if listed tokens exist but CoinGecko's market data couldn't be loaded. */
  marketChangeUnavailable: boolean;
  fetchedAt: number;
};

function toNumber(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function buildCompareData(
  requested: string[],
  multi: MultiTokensResponse,
  market: CoinMarketResponse | null,
  fetchedAt: number,
): CompareData {
  const base = buildWatchlistData(requested, multi, market, fetchedAt);
  const attrs = new Map((multi.data ?? []).map((t) => [t.attributes.address, t.attributes]));
  const byAddress = new Map(
    base.tokens.map((t): [string, CompareToken] => {
      const a = attrs.get(t.address);
      return [
        t.address,
        {
          ...t,
          volume24hUsd: toNumber(a?.volume_usd?.h24),
          liquidityUsd: toNumber(a?.total_reserve_in_usd),
          marketCapUsd: toNumber(a?.market_cap_usd),
          fdvUsd: toNumber(a?.fdv_usd),
        },
      ];
    }),
  );

  return {
    tokens: requested.flatMap((addr) => byAddress.get(addr) ?? []),
    missing: base.missing,
    marketChangeUnavailable: base.marketChangeUnavailable,
    fetchedAt,
  };
}
