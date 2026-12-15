import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { getTokenDetails, type TokenDetails, type TokenPool } from "@/lib/coingecko";
import { formatCompactUsd, formatPrice, formatTimeUtc } from "@/lib/format";
import {
  coingeckoCoinUrl,
  geckoTerminalPoolUrl,
  geckoTerminalTokenUrl,
  isSolanaAddress,
  solscanTokenUrl,
} from "@/lib/solana";
import { ChangeBadge } from "./change-badge";
import { CopyButton } from "./copy-button";
import { ErrorCard } from "./error-card";
import { CommunityLogoNote, TokenLogo } from "./token-logo";
import { WatchlistButton } from "./watchlist-button";

const panel = "rounded-2xl border border-white/[0.07] bg-white/[0.025]";

export async function TokenDetailsView({ address }: { address: string }) {
  // Malformed addresses never reach the API.
  if (!isSolanaAddress(address)) notFound();

  const result = await getTokenDetails(address);
  if (!result.ok) {
    if (result.code === "not_found") notFound();
    return <ErrorCard title="Couldn't load this token" code={result.code} />;
  }
  const token = result.data;

  return (
    <div className="flex flex-col gap-6">
      <Overview token={token} />
      <AddressCard token={token} />
      <PoolsSection token={token} />
    </div>
  );
}

/* ---------------------------------------------------------------- */

function Overview({ token }: { token: TokenDetails }) {
  const listed = Boolean(token.coingeckoId);
  return (
    <section className={`relative overflow-hidden p-5 sm:p-6 ${panel}`}>
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-gradient-to-br from-violet-500/20 to-emerald-400/10 blur-3xl"
      />
      <div className="relative">
        <div className="flex flex-wrap items-center gap-3">
          <TokenLogo logo={token.logo} symbol={token.symbol} size="lg" />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight text-white sm:text-2xl">
              {token.name}
            </h1>
            <p className="text-sm text-zinc-500">{token.symbol} · Solana</p>
          </div>
          <ListingBadge listed={listed} />
          <div className="w-full sm:ml-auto sm:w-auto">
            <WatchlistButton address={token.address} symbol={token.symbol} name={token.name} />
          </div>
        </div>

        {token.logo?.source === "community" ? (
          <div className="mt-3">
            <CommunityLogoNote />
          </div>
        ) : null}

        {!listed ? (
          <p
            role="note"
            className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-sm text-amber-200/90"
          >
            This token isn&apos;t listed on CoinGecko. Many unlisted tokens imitate
            well-known ones, and their reported liquidity can be unrealistic. Verify
            the mint address before relying on any figure below.
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-baseline gap-3">
          <p className="font-mono text-4xl font-semibold tracking-tight text-white tabular-nums sm:text-5xl">
            {formatPrice(token.priceUsd)}
          </p>
          {token.change24h ? (
            <>
              <ChangeBadge value={token.change24h.value} size="lg" />
              <span className="text-xs text-zinc-500">
                24h · {token.change24h.poolName} on {token.change24h.dexName}
              </span>
            </>
          ) : (
            <span className="text-xs text-zinc-500">24h change not available for this token</span>
          )}
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="24h volume" sub="all pools" value={token.volume24hUsd} />
          <Stat label="Liquidity" sub="all pools, as reported" value={token.totalLiquidityUsd} />
          <Stat label="Market cap" sub="as reported by CoinGecko" value={token.marketCapUsd} />
          <Stat label="FDV" sub="price × Solana supply" value={token.fdvUsd} />
        </dl>
        <p className="mt-3 text-xs text-zinc-500">
          &ldquo;—&rdquo; means CoinGecko doesn&apos;t report this figure. For tokens on several
          chains (such as USDC), market cap covers all chains while FDV covers Solana
          only. Fetched {formatTimeUtc(token.fetchedAt)}.
        </p>
      </div>
    </section>
  );
}

function Stat({ label, sub, value }: { label: string; sub: string; value: number | null }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-black/20 px-4 py-3">
      <dt className="text-xs text-zinc-400">
        {label} <span className="text-zinc-600">· {sub}</span>
      </dt>
      <dd className="mt-1 font-mono text-lg font-medium text-zinc-100 tabular-nums">
        {formatCompactUsd(value)}
      </dd>
    </div>
  );
}

function ListingBadge({ listed }: { listed: boolean }) {
  return listed ? (
    <span className="rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-300">
      Listed on CoinGecko
    </span>
  ) : (
    <span className="rounded-md border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-300">
      Unlisted
    </span>
  );
}

/* ---------------------------------------------------------------- */

function AddressCard({ token }: { token: TokenDetails }) {
  return (
    <section className={`p-5 sm:p-6 ${panel}`}>
      <h2 className="text-sm font-medium text-zinc-300">Mint address</h2>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <code
          data-testid="mint-address"
          className="min-w-0 flex-1 break-all rounded-lg border border-white/[0.06] bg-black/30 px-3 py-2 font-mono text-sm text-zinc-100"
        >
          {token.address}
        </code>
        <CopyButton value={token.address} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <ExternalLink href={geckoTerminalTokenUrl(token.address)}>GeckoTerminal</ExternalLink>
        <ExternalLink href={solscanTokenUrl(token.address)}>Solscan</ExternalLink>
        {token.coingeckoId ? (
          <ExternalLink href={coingeckoCoinUrl(token.coingeckoId)}>CoinGecko</ExternalLink>
        ) : null}
      </div>
    </section>
  );
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.07]"
    >
      {children}
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-3 w-3 text-zinc-500" aria-hidden>
        <path d="M8 4h8v8M16 4 7 13M4 8v8h8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </a>
  );
}

/* ---------------------------------------------------------------- */

function PoolsSection({ token }: { token: TokenDetails }) {
  const { pools, poolsInResponse } = token;
  return (
    <section className={panel} aria-label="Top pools">
      <div className="px-5 py-4">
        <h2 className="text-base font-semibold text-white">Top pools</h2>
        <p className="mt-0.5 text-xs text-zinc-500">
          {pools.length
            ? `Top ${pools.length} of the ${poolsInResponse} most-traded pools (24h) returned by CoinGecko: pools paired with CoinGecko-listed tokens first, then by liquidity. Price is this token's price in each pool; 24h change is only available where ${token.symbol} is the pool's base token.`
            : "CoinGecko returned no pools for this token."}
        </p>
      </div>

      {pools.length ? (
        <>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-white/[0.06] text-left text-xs uppercase tracking-wider text-zinc-500">
                  <th className="py-3 pl-5 pr-3 font-medium">Pool</th>
                  <th className="px-3 py-3 font-medium">DEX</th>
                  <th className="px-3 py-3 text-right font-medium">Price</th>
                  <th className="px-3 py-3 text-right font-medium">24h</th>
                  <th className="px-3 py-3 text-right font-medium">24h volume</th>
                  <th className="py-3 pl-3 pr-5 text-right font-medium">Liquidity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {pools.map((pool) => (
                  <tr key={pool.address} className="transition hover:bg-white/[0.02]">
                    <td className="py-3.5 pl-5 pr-3"><PoolName pool={pool} /></td>
                    <td className="px-3 py-3.5"><DexTag name={pool.dexName} /></td>
                    <td className="px-3 py-3.5 text-right font-mono text-zinc-100 tabular-nums">{formatPrice(pool.priceUsd)}</td>
                    <td className="px-3 py-3.5 text-right"><ChangeBadge value={pool.change24h} /></td>
                    <td className="px-3 py-3.5 text-right font-mono text-zinc-300 tabular-nums">{formatCompactUsd(pool.volume24hUsd)}</td>
                    <td className="py-3.5 pl-3 pr-5 text-right font-mono text-zinc-300 tabular-nums">{formatCompactUsd(pool.liquidityUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-white/[0.05] border-t border-white/[0.06] md:hidden">
            {pools.map((pool) => (
              <li key={pool.address} className="px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <PoolName pool={pool} />
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-sm text-zinc-100 tabular-nums">{formatPrice(pool.priceUsd)}</p>
                    <div className="mt-1"><ChangeBadge value={pool.change24h} /></div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                  <DexTag name={pool.dexName} />
                  <span className="text-zinc-500">Vol <span className="font-mono text-zinc-300">{formatCompactUsd(pool.volume24hUsd)}</span></span>
                  <span className="text-zinc-500">Liq <span className="font-mono text-zinc-300">{formatCompactUsd(pool.liquidityUsd)}</span></span>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

function PoolName({ pool }: { pool: TokenPool }) {
  return (
    <div className="min-w-0">
      <a
        href={geckoTerminalPoolUrl(pool.address)}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-zinc-100 hover:text-white hover:underline hover:decoration-white/30 hover:underline-offset-4"
        title={`${pool.name} on GeckoTerminal`}
      >
        {pool.name}
      </a>
      {!pool.pairedWith.listed ? (
        <span className="mt-1 block w-fit rounded border border-amber-500/20 bg-amber-500/10 px-1.5 py-px text-[10px] font-medium text-amber-300">
          Paired with unlisted token ({pool.pairedWith.symbol})
        </span>
      ) : null}
    </div>
  );
}

function DexTag({ name }: { name: string }) {
  return (
    <span className="inline-flex rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-xs text-zinc-300">
      {name}
    </span>
  );
}

/* ---------------------------------------------------------------- */

export function TokenDetailsSkeleton() {
  const bar = "animate-pulse rounded-md bg-white/[0.06]";
  return (
    <div className="flex flex-col gap-6" aria-busy aria-label="Loading token details">
      <div className={`p-5 sm:p-6 ${panel}`}>
        <div className="flex items-center gap-3">
          <div className={`h-11 w-11 rounded-full ${bar}`} />
          <div className="space-y-2">
            <div className={`h-4 w-32 ${bar}`} />
            <div className={`h-3 w-20 ${bar}`} />
          </div>
        </div>
        <div className={`mt-5 h-11 w-56 ${bar}`} />
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <div key={i} className={`h-[68px] ${bar}`} />)}
        </div>
      </div>
      <div className={`h-36 ${panel}`} />
      <div className={`p-5 ${panel}`}>
        <div className={`h-4 w-28 ${bar}`} />
        {Array.from({ length: 5 }, (_, i) => <div key={i} className={`mt-4 h-8 ${bar}`} />)}
      </div>
    </div>
  );
}
