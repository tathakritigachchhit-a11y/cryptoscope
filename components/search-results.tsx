import { searchSolanaTokens, type TokenSearchResult } from "@/lib/coingecko";
import { formatCompactUsd, formatPrice, formatTimeUtc } from "@/lib/format";
import { SEARCH_MIN_LENGTH } from "@/lib/search";
import { ChangeBadge } from "./change-badge";
import { ErrorCard } from "./error-card";
import { CommunityLogoNote } from "./token-logo";
import { TokenCell } from "./token-cell";
import { Card, cardClass, DexTag, rowHover, SectionHeader, skeletonClass, thClass } from "./ui";

const poolUrl = (address: string) =>
  `https://www.geckoterminal.com/solana/pools/${address}`;

export async function SearchResults({ query }: { query: string }) {
  if (query.length < SEARCH_MIN_LENGTH) {
    return (
      <p className={`${cardClass} px-5 py-4 text-sm text-zinc-400`}>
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
      <Card className="px-5 py-8 text-center">
        <p className="text-sm font-medium text-zinc-200">
          No Solana tokens found for &ldquo;{query}&rdquo;
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          Try a different name or symbol, or paste a token mint address.
        </p>
      </Card>
    );
  }

  return (
    <section aria-label="Search results">
      <ResultsHeader query={query} count={results.length} fetchedAt={fetchedAt} />
      <Card className="overflow-hidden">
        {/* Desktop / tablet table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line-soft text-left">
                <th className={`py-3 pl-5 pr-3 ${thClass}`}>Token</th>
                <th className={`px-3 py-3 text-right ${thClass}`}>Price</th>
                <th className={`px-3 py-3 text-right ${thClass}`}>24h</th>
                <th className={`px-3 py-3 text-right ${thClass}`}>Liquidity</th>
                <th className={`py-3 pl-3 pr-5 ${thClass}`}>Top pool</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {results.map((t) => (
                <tr key={t.address} className={rowHover}>
                  <td className="py-3.5 pl-5 pr-3">
                    <TokenCell token={t} />
                  </td>
                  <td className="px-3 py-3.5 text-right font-medium text-zinc-100 tabular-nums">
                    {formatPrice(t.priceUsd)}
                  </td>
                  <td className="px-3 py-3.5 text-right">
                    <ChangeBadge value={t.change24h} />
                  </td>
                  <td className="px-3 py-3.5 text-right text-zinc-300 tabular-nums">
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
        <ul className="divide-y divide-line-soft md:hidden">
          {results.map((t) => (
            <li key={t.address} className="px-4 py-4">
              <div className="flex items-start justify-between gap-3">
                <TokenCell token={t} />
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium text-zinc-100 tabular-nums">
                    {formatPrice(t.priceUsd)}
                  </p>
                  <div className="mt-1">
                    <ChangeBadge value={t.change24h} />
                  </div>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 pl-12 text-xs">
                <dt className="text-zinc-500">Liquidity</dt>
                <dt className="text-zinc-500">Top pool</dt>
                <dd className="tabular-nums text-zinc-300">{formatCompactUsd(t.topPool.liquidityUsd)}</dd>
                <dd className="min-w-0">
                  <PoolCell token={t} />
                </dd>
              </dl>
            </li>
          ))}
        </ul>
        {results.some((t) => t.logo?.source === "community") ? (
          <div className="border-t border-line-soft px-4 py-3 sm:px-5">
            <CommunityLogoNote />
          </div>
        ) : null}
      </Card>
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
    <SectionHeader
      title={
        <>
          Results for &ldquo;{query}&rdquo;
          {count ? <span className="ml-2 text-sm font-normal text-zinc-500">{count}</span> : null}
        </>
      }
      description="Price, 24h change and liquidity from each token's top pool (deepest pool against a CoinGecko-listed token where available). Unlisted tokens may be look-alikes, so verify the mint address."
      meta={fetchedAt ? <span>Fetched {formatTimeUtc(fetchedAt)}</span> : null}
    />
  );
}

function PoolCell({ token }: { token: TokenSearchResult }) {
  const { topPool, poolCount } = token;
  return (
    <a
      href={poolUrl(topPool.address)}
      target="_blank"
      rel="noopener noreferrer"
      className="group -my-2.5 inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 py-2.5 text-xs"
      title={`${topPool.name} on GeckoTerminal`}
    >
      <span className="truncate text-zinc-300 group-hover:text-white group-hover:underline group-hover:decoration-zinc-600 group-hover:underline-offset-4">
        {topPool.name}
      </span>
      <DexTag name={topPool.dexName} />
      {poolCount > 1 ? <span className="text-zinc-500">+{poolCount - 1} more</span> : null}
    </a>
  );
}

export function SearchResultsSkeleton({ query }: { query: string }) {
  return (
    <section aria-busy aria-label={`Searching for ${query}`}>
      <ResultsHeader query={query} count={0} />
      <Card className="divide-y divide-line-soft">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-4 sm:px-5">
            <div className={`h-9 w-9 rounded-full ${skeletonClass}`} />
            <div className="space-y-2">
              <div className={`h-3.5 w-24 ${skeletonClass}`} />
              <div className={`h-3 w-36 ${skeletonClass}`} />
            </div>
            <div className={`ml-auto h-3.5 w-20 ${skeletonClass}`} />
          </div>
        ))}
      </Card>
    </section>
  );
}
