import { getTrendingSolanaPools, type TrendingPool } from "@/lib/coingecko";
import { formatCompactUsd, formatPrice, formatTimeUtc } from "@/lib/format";
import { ChangeBadge } from "./change-badge";
import { ErrorCard } from "./error-card";
import { CommunityLogoNote, TokenLogo } from "./token-logo";

const poolUrl = (address: string) =>
  `https://www.geckoterminal.com/solana/pools/${address}`;

export async function TrendingPools() {
  const result = await getTrendingSolanaPools(10);
  if (!result.ok) {
    return <ErrorCard title="Couldn't load trending Solana pools" code={result.code} />;
  }
  const { pools, fetchedAt } = result.data;

  if (pools.length === 0) {
    return (
      <p className="rounded-2xl border border-white/[0.07] bg-white/[0.025] px-5 py-4 text-sm text-zinc-400">
        CoinGecko returned no trending Solana pools right now.
      </p>
    );
  }

  return (
    <section className="rounded-2xl border border-white/[0.07] bg-white/[0.025]">
      <PoolsHeader fetchedAt={fetchedAt} />

      {/* Desktop / tablet table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-white/[0.06] text-left text-xs uppercase tracking-wider text-zinc-500">
              <th className="py-3 pl-5 pr-2 font-medium">#</th>
              <th className="px-3 py-3 font-medium">Pool</th>
              <th className="px-3 py-3 font-medium">DEX</th>
              <th className="px-3 py-3 text-right font-medium">Price</th>
              <th className="px-3 py-3 text-right font-medium">24h</th>
              <th className="px-3 py-3 text-right font-medium">24h volume</th>
              <th className="py-3 pl-3 pr-5 text-right font-medium">Liquidity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.04]">
            {pools.map((pool, i) => (
              <tr key={pool.id} className="transition hover:bg-white/[0.02]">
                <td className="py-3.5 pl-5 pr-2 font-mono text-xs text-zinc-500">{i + 1}</td>
                <td className="px-3 py-3.5">
                  <PoolName pool={pool} />
                </td>
                <td className="px-3 py-3.5">
                  <DexTag name={pool.dexName} />
                </td>
                <td className="px-3 py-3.5 text-right font-mono text-zinc-100 tabular-nums">
                  {formatPrice(pool.priceUsd)}
                </td>
                <td className="px-3 py-3.5 text-right">
                  <ChangeBadge value={pool.change24h} />
                </td>
                <td className="px-3 py-3.5 text-right font-mono text-zinc-300 tabular-nums">
                  {formatCompactUsd(pool.volume24hUsd)}
                </td>
                <td className="py-3.5 pl-3 pr-5 text-right font-mono text-zinc-300 tabular-nums">
                  {formatCompactUsd(pool.liquidityUsd)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <ul className="divide-y divide-white/[0.05] border-t border-white/[0.06] md:hidden">
        {pools.map((pool, i) => (
          <li key={pool.id} className="px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-4 font-mono text-xs text-zinc-500">{i + 1}</span>
                <PoolName pool={pool} />
              </div>
              <div className="text-right">
                <p className="font-mono text-sm text-zinc-100 tabular-nums">
                  {formatPrice(pool.priceUsd)}
                </p>
                <div className="mt-1">
                  <ChangeBadge value={pool.change24h} />
                </div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 pl-7 text-xs">
              <DexTag name={pool.dexName} />
              <span className="text-zinc-500">
                Vol <span className="font-mono text-zinc-300">{formatCompactUsd(pool.volume24hUsd)}</span>
              </span>
              <span className="text-zinc-500">
                Liq <span className="font-mono text-zinc-300">{formatCompactUsd(pool.liquidityUsd)}</span>
              </span>
            </div>
          </li>
        ))}
      </ul>
      {pools.some((p) => p.baseLogo?.source === "community") ? (
        <div className="border-t border-white/[0.06] px-5 py-3">
          <CommunityLogoNote />
        </div>
      ) : null}
    </section>
  );
}

export function PoolsHeader({ fetchedAt }: { fetchedAt?: number }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-2 px-5 py-4">
      <div>
        <h2 className="text-base font-semibold text-white">Trending Solana pools</h2>
        <p className="mt-0.5 text-xs text-zinc-500">
          Top 10 by CoinGecko on-chain trending score. Unvetted tokens, not
          recommendations.
        </p>
      </div>
      {fetchedAt ? (
        <p className="text-xs text-zinc-500">Fetched {formatTimeUtc(fetchedAt)}</p>
      ) : null}
    </div>
  );
}

function PoolName({ pool }: { pool: TrendingPool }) {
  return (
    <a
      href={poolUrl(pool.address)}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center gap-3"
      title={`${pool.name} on GeckoTerminal`}
    >
      <TokenLogo logo={pool.baseLogo} symbol={pool.baseSymbol} />
      <span className="min-w-0">
        <span className="block truncate font-medium text-zinc-100 group-hover:text-white group-hover:underline group-hover:decoration-white/30 group-hover:underline-offset-4">
          {pool.baseSymbol}
          <span className="text-zinc-500"> / {pool.quoteSymbol}</span>
        </span>
        <span className="block max-w-[180px] truncate text-xs text-zinc-500">{pool.baseName}</span>
      </span>
    </a>
  );
}

function DexTag({ name }: { name: string }) {
  return (
    <span className="inline-flex rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-xs text-zinc-300">
      {name}
    </span>
  );
}
