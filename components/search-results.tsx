import Link from "next/link";
import { searchSolanaTokens, type TokenSearchResult } from "@/lib/coingecko";
import { formatCompactUsd, formatPrice, formatTimeUtc } from "@/lib/format";
import { SEARCH_MIN_LENGTH } from "@/lib/search";
import { ChangeBadge } from "./change-badge";
import { ErrorCard } from "./error-card";
import { CommunityLogoNote, TokenLogo } from "./token-logo";

const poolUrl = (address: string) =>
  `https://www.geckoterminal.com/solana/pools/${address}`;
const shortAddress = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

const panel = "rounded-2xl border border-white/[0.07] bg-white/[0.025]";

export async function SearchResults({ query }: { query: string }) {
  if (query.length < SEARCH_MIN_LENGTH) {
    return (
      <p className={`${panel} px-5 py-4 text-sm text-zinc-400`}>
        Type at least {SEARCH_MIN_LENGTH} characters to search.
      </p>
    );
  }

  const result = await searchSolanaTokens(query);
  if (!result.ok) {
    return <ErrorCard title="Search failed" code={result.code} />;
  }
  const { results, fetchedAt } = result.data;

  if (results.length === 0) {
    return (
      <div className={`${panel} px-5 py-8 text-center`}>
        <p className="text-sm font-medium text-zinc-200">
          No Solana tokens found for &ldquo;{query}&rdquo;
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          Try a different name or symbol, or paste a token mint address.
        </p>
      </div>
    );
  }

  return (
    <section className={panel} aria-label="Search results">
      <ResultsHeader query={query} count={results.length} fetchedAt={fetchedAt} />

      {/* Desktop / tablet table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-white/[0.06] text-left text-xs uppercase tracking-wider text-zinc-500">
              <th className="py-3 pl-5 pr-3 font-medium">Token</th>
              <th className="px-3 py-3 text-right font-medium">Price</th>
              <th className="px-3 py-3 text-right font-medium">24h</th>
              <th className="px-3 py-3 text-right font-medium">Liquidity</th>
              <th className="py-3 pl-3 pr-5 font-medium">Top pool</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.04]">
            {results.map((t) => (
              <tr key={t.address} className="transition hover:bg-white/[0.02]">
                <td className="py-3.5 pl-5 pr-3">
                  <TokenCell token={t} />
                </td>
                <td className="px-3 py-3.5 text-right font-mono text-zinc-100 tabular-nums">
                  {formatPrice(t.priceUsd)}
                </td>
                <td className="px-3 py-3.5 text-right">
                  <ChangeBadge value={t.change24h} />
                </td>
                <td className="px-3 py-3.5 text-right font-mono text-zinc-300 tabular-nums">
                  {formatCompactUsd(t.topPool.liquidityUsd)}
                </td>
                <td className="py-3.5 pl-3 pr-5">
                  <PoolCell token={t} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="divide-y divide-white/[0.05] border-t border-white/[0.06] md:hidden">
        {results.map((t) => (
          <li key={t.address} className="px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <TokenCell token={t} />
              <div className="shrink-0 text-right">
                <p className="font-mono text-sm text-zinc-100 tabular-nums">
                  {formatPrice(t.priceUsd)}
                </p>
                <div className="mt-1">
                  <ChangeBadge value={t.change24h} />
                </div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 pl-11 text-xs">
              <span className="text-zinc-500">
                Liq{" "}
                <span className="font-mono text-zinc-300">
                  {formatCompactUsd(t.topPool.liquidityUsd)}
                </span>
              </span>
              <PoolCell token={t} />
            </div>
          </li>
        ))}
      </ul>
      {results.some((t) => t.logo?.source === "community") ? (
        <div className="border-t border-white/[0.06] px-5 py-3">
          <CommunityLogoNote />
        </div>
      ) : null}
    </section>
  );
}

function ResultsHeader({
  query,
  count,
  fetchedAt,
}: {
  query: string;
  count: number;
  fetchedAt?: number;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2 px-5 py-4">
      <div>
        <h2 className="text-base font-semibold text-white">
          Results for &ldquo;{query}&rdquo;
          {count ? <span className="ml-2 text-sm font-normal text-zinc-500">{count}</span> : null}
        </h2>
        <p className="mt-0.5 text-xs text-zinc-500">
          Price, 24h change and liquidity from each token&apos;s top pool
          (deepest pool against a CoinGecko-listed token where available).
          Unlisted tokens may be look-alikes, so verify the mint address.
        </p>
      </div>
      {fetchedAt ? (
        <p className="text-xs text-zinc-500">Fetched {formatTimeUtc(fetchedAt)}</p>
      ) : null}
    </div>
  );
}

function TokenCell({ token }: { token: TokenSearchResult }) {
  const listed = Boolean(token.coingeckoId);
  return (
    <Link
      href={`/token/${token.address}`}
      aria-label={`View ${token.symbol} (${token.name}) details`}
      className="group flex min-w-0 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-violet-500/40"
    >
      <TokenLogo logo={token.logo} symbol={token.symbol} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium text-zinc-100 group-hover:text-white group-hover:underline group-hover:decoration-white/30 group-hover:underline-offset-4">
            {token.symbol}
          </span>
          {listed ? (
            <span className="rounded border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-px text-[10px] font-medium text-emerald-300">
              Listed on CoinGecko
            </span>
          ) : (
            <span className="rounded border border-amber-500/20 bg-amber-500/10 px-1.5 py-px text-[10px] font-medium text-amber-300">
              Unlisted
            </span>
          )}
        </div>
        <p className="max-w-[220px] truncate text-xs text-zinc-500">
          {token.name} · <span className="font-mono" title={token.address}>{shortAddress(token.address)}</span>
        </p>
      </div>
    </Link>
  );
}

function PoolCell({ token }: { token: TokenSearchResult }) {
  const { topPool, poolCount } = token;
  return (
    <a
      href={poolUrl(topPool.address)}
      target="_blank"
      rel="noopener noreferrer"
      className="group inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"
      title={`${topPool.name} on GeckoTerminal`}
    >
      <span className="text-zinc-300 group-hover:text-white group-hover:underline group-hover:decoration-white/30 group-hover:underline-offset-4">
        {topPool.name}
      </span>
      <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-zinc-300">
        {topPool.dexName}
      </span>
      {poolCount > 1 ? <span className="text-zinc-500">+{poolCount - 1} more</span> : null}
    </a>
  );
}

export function SearchResultsSkeleton({ query }: { query: string }) {
  const bar = "animate-pulse rounded-md bg-white/[0.06]";
  return (
    <div className={panel} aria-busy aria-label={`Searching for ${query}`}>
      <ResultsHeader query={query} count={0} />
      <div className="divide-y divide-white/[0.04] border-t border-white/[0.06]">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4">
            <div className={`h-8 w-8 rounded-full ${bar}`} />
            <div className="space-y-1.5">
              <div className={`h-3 w-24 ${bar}`} />
              <div className={`h-2.5 w-36 ${bar}`} />
            </div>
            <div className={`ml-auto h-3 w-20 ${bar}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
