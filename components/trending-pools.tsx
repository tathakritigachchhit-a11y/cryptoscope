import { getTrendingSolanaPools, type TrendingPool } from "@/lib/coingecko";
import { formatCompactUsd, formatPrice, formatTimeUtc } from "@/lib/format";
import { ChangeBadge } from "./change-badge";
import { ErrorCard } from "./error-card";
import { CommunityLogoNote, TokenLogo } from "./token-logo";
import { Card, DexTag, rowHover, SectionHeader, thClass } from "./ui";

const poolUrl = (address: string) =>
  `https://www.geckoterminal.com/solana/pools/${address}`;

export async function TrendingPools() {
  const result = await getTrendingSolanaPools(10);
  if (!result.ok) {
    return (
      <section aria-label="Trending Solana pools">
        <PoolsHeader />
        <ErrorCard title="Couldn't load trending Solana pools" code={result.code} />
      </section>
    );
  }
  const { pools, fetchedAt } = result.data;

  if (pools.length === 0) {
    return (
      <section aria-label="Trending Solana pools">
        <PoolsHeader fetchedAt={fetchedAt} />
        <Card className="px-5 py-6 text-sm text-zinc-400">
          CoinGecko returned no trending Solana pools right now.
        </Card>
      </section>
    );
  }

  return (
    <section aria-label="Trending Solana pools">
      <PoolsHeader fetchedAt={fetchedAt} />
      <Card className="overflow-hidden">
        {/* Desktop / tablet table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line-soft text-left">
                <th className={`w-12 py-3 pl-5 pr-2 ${thClass}`}>#</th>
                <th className={`px-3 py-3 ${thClass}`}>Pool</th>
                <th className={`px-3 py-3 ${thClass}`}>DEX</th>
                <th className={`px-3 py-3 text-right ${thClass}`}>Price</th>
                <th className={`px-3 py-3 text-right ${thClass}`}>24h</th>
                <th className={`px-3 py-3 text-right ${thClass}`}>24h volume</th>
                <th className={`py-3 pl-3 pr-5 text-right ${thClass}`}>Liquidity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {pools.map((pool, i) => (
                <tr key={pool.id} className={rowHover}>
                  <td className="py-3.5 pl-5 pr-2 text-sm tabular-nums text-zinc-500">{i + 1}</td>
                  <td className="px-3 py-3.5">
                    <PoolName pool={pool} />
                  </td>
                  <td className="px-3 py-3.5">
                    <DexTag name={pool.dexName} />
                  </td>
                  <td className="px-3 py-3.5 text-right font-medium text-zinc-100 tabular-nums">
                    {formatPrice(pool.priceUsd)}
                  </td>
                  <td className="px-3 py-3.5 text-right">
                    <ChangeBadge value={pool.change24h} />
                  </td>
                  <td className="px-3 py-3.5 text-right text-zinc-300 tabular-nums">
                    {formatCompactUsd(pool.volume24hUsd)}
                  </td>
                  <td className="py-3.5 pl-3 pr-5 text-right text-zinc-300 tabular-nums">
                    {formatCompactUsd(pool.liquidityUsd)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <ul className="divide-y divide-line-soft md:hidden">
          {pools.map((pool, i) => (
            <li key={pool.id} className="px-4 py-4">
              <div className="flex items-start gap-3">
                <span className="w-5 shrink-0 pt-2 text-sm tabular-nums text-zinc-500">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <PoolName pool={pool} />
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-medium text-zinc-100 tabular-nums">
                    {formatPrice(pool.priceUsd)}
                  </p>
                  <div className="mt-1">
                    <ChangeBadge value={pool.change24h} />
                  </div>
                </div>
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 pl-8 text-xs">
                <div className="min-w-0">
                  <dt className="text-zinc-500">DEX</dt>
                  <dd className="mt-0.5 truncate text-zinc-300">{pool.dexName}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-zinc-500">24h vol</dt>
                  <dd className="mt-0.5 tabular-nums text-zinc-300">{formatCompactUsd(pool.volume24hUsd)}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-zinc-500">Liquidity</dt>
                  <dd className="mt-0.5 tabular-nums text-zinc-300">{formatCompactUsd(pool.liquidityUsd)}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
        {pools.some((p) => p.baseLogo?.source === "community") ? (
          <div className="border-t border-line-soft px-4 py-3 sm:px-5">
            <CommunityLogoNote />
          </div>
        ) : null}
      </Card>
    </section>
  );
}

export function PoolsHeader({ fetchedAt }: { fetchedAt?: number }) {
  return (
    <SectionHeader
      title="Trending Solana pools"
      description="Top 10 by CoinGecko on-chain trending score. Unvetted tokens, not recommendations."
      meta={fetchedAt ? <span>Fetched {formatTimeUtc(fetchedAt)}</span> : null}
    />
  );
}

function PoolName({ pool }: { pool: TrendingPool }) {
  return (
    <a
      href={poolUrl(pool.address)}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex min-w-0 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      title={`${pool.name} on GeckoTerminal`}
    >
      <TokenLogo logo={pool.baseLogo} symbol={pool.baseSymbol} size="md" />
      <span className="min-w-0">
        <span className="block truncate font-medium text-zinc-100 group-hover:text-white">
          {pool.baseSymbol}
          <span className="font-normal text-zinc-500"> / {pool.quoteSymbol}</span>
        </span>
        <span className="block max-w-[200px] truncate text-xs text-zinc-500">{pool.baseName}</span>
      </span>
    </a>
  );
}
