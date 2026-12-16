import { Suspense, type ReactNode } from "react";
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
import { PriceHistorySection, PriceHistorySkeleton } from "./price-history-section";
import { CommunityLogoNote, TokenLogo } from "./token-logo";
import {
  Badge,
  Card,
  DexTag,
  ExternalIcon,
  ListingBadge,
  rowHover,
  SectionHeader,
  skeletonClass,
  Stat,
  thClass,
} from "./ui";
import { WatchlistButton } from "./watchlist-button";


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
    <div className="flex flex-col gap-8">
      <Overview token={token} />
      <Suspense fallback={<PriceHistorySkeleton />}>
        <PriceHistorySection token={token} />
      </Suspense>
      <AddressCard token={token} />
      <PoolsSection token={token} />
    </div>
  );
}

/* ---------------------------------------------------------------- */

function Overview({ token }: { token: TokenDetails }) {
  const listed = Boolean(token.coingeckoId);
  return (
    <Card as="section" aria-label="Token overview" className="p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          <TokenLogo logo={token.logo} symbol={token.symbol} size="lg" />
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight text-white sm:text-2xl">
              {token.name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-zinc-500">
              <span>{token.symbol} · Solana</span>
              <ListingBadge listed={listed} />
            </div>
          </div>
        </div>
        <WatchlistButton address={token.address} symbol={token.symbol} name={token.name} />
      </div>

      {token.logo?.source === "community" ? (
        <div className="mt-4">
          <CommunityLogoNote />
        </div>
      ) : null}

      {!listed ? (
        <p
          role="note"
          className="mt-4 flex gap-2.5 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] px-3.5 py-3 text-sm leading-relaxed text-amber-200/90"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden>
            <path d="M10 3.5 17.5 16.5h-15L10 3.5Z" strokeLinejoin="round" />
            <path d="M10 8.5v3.5M10 14.2v.1" strokeLinecap="round" />
          </svg>
          <span>
            This token isn&apos;t listed on CoinGecko. Many unlisted tokens imitate
            well-known ones, and their reported liquidity can be unrealistic. Verify
            the mint address before relying on any figure below.
          </span>
        </p>
      ) : null}

      <div className="mt-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-4xl font-semibold tracking-tight text-white tabular-nums sm:text-5xl">
            {formatPrice(token.priceUsd)}
          </p>
          {token.change24h ? <ChangeBadge value={token.change24h.value} size="lg" /> : null}
        </div>
        <p className="mt-2 text-sm text-zinc-500">
          {token.change24h
            ? `24h change · ${token.change24h.poolName} on ${token.change24h.dexName}`
            : "24h change not available for this token"}
        </p>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line-soft pt-5 lg:grid-cols-4">
        <Stat label="24h volume" hint="All pools" value={formatCompactUsd(token.volume24hUsd)} />
        <Stat label="Liquidity" hint="All pools, as reported" value={formatCompactUsd(token.totalLiquidityUsd)} />
        <Stat label="Market cap" hint="As reported by CoinGecko" value={formatCompactUsd(token.marketCapUsd)} />
        <Stat label="FDV" hint="Price × Solana supply" value={formatCompactUsd(token.fdvUsd)} />
      </dl>
      <p className="mt-5 text-xs leading-relaxed text-zinc-500">
        &ldquo;—&rdquo; means CoinGecko doesn&apos;t report this figure. For tokens on several
        chains (such as USDC), market cap covers all chains while FDV covers Solana
        only. Fetched {formatTimeUtc(token.fetchedAt)}.
      </p>
    </Card>
  );
}

/* ---------------------------------------------------------------- */

function AddressCard({ token }: { token: TokenDetails }) {
  return (
    <Card as="section" aria-label="Mint address" className="p-5 sm:p-6">
      <h2 className="text-sm font-medium text-zinc-300">Mint address</h2>
      <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <code
          data-testid="mint-address"
          className="min-w-0 flex-1 break-all rounded-lg border border-line-soft bg-canvas px-3 py-2.5 font-mono text-[13px] leading-relaxed text-zinc-200"
        >
          {token.address}
        </code>
        <CopyButton value={token.address} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs text-zinc-500">View on</span>
        <ExternalLink href={solscanTokenUrl(token.address)}>Solscan</ExternalLink>
        <ExternalLink href={geckoTerminalTokenUrl(token.address)}>GeckoTerminal</ExternalLink>
        {token.coingeckoId ? (
          <ExternalLink href={coingeckoCoinUrl(token.coingeckoId)}>CoinGecko</ExternalLink>
        ) : null}
      </div>
    </Card>
  );
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-raised px-3 text-sm text-zinc-200 outline-none transition-colors hover:border-zinc-600 hover:text-white focus-visible:ring-2 focus-visible:ring-accent/50"
    >
      {children}
      <ExternalIcon />
    </a>
  );
}

/* ---------------------------------------------------------------- */

function PoolsSection({ token }: { token: TokenDetails }) {
  const { pools, poolsInResponse } = token;
  return (
    <section aria-label="Top pools">
      <SectionHeader
        title="Top pools"
        description={
          pools.length
            ? `Top ${pools.length} of the ${poolsInResponse} most-traded pools (24h) returned by CoinGecko: pools paired with CoinGecko-listed tokens first, then by liquidity. Price is this token's price in each pool; 24h change is only available where ${token.symbol} is the pool's base token.`
            : "CoinGecko returned no pools for this token."
        }
      />

      {pools.length ? (
        <Card className="overflow-hidden">
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line-soft text-left">
                  <th className={`py-3 pl-5 pr-3 ${thClass}`}>Pool</th>
                  <th className={`px-3 py-3 ${thClass}`}>DEX</th>
                  <th className={`px-3 py-3 text-right ${thClass}`}>Price</th>
                  <th className={`px-3 py-3 text-right ${thClass}`}>24h</th>
                  <th className={`px-3 py-3 text-right ${thClass}`}>24h volume</th>
                  <th className={`py-3 pl-3 pr-5 text-right ${thClass}`}>Liquidity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {pools.map((pool) => (
                  <tr key={pool.address} className={rowHover}>
                    <td className="py-3.5 pl-5 pr-3"><PoolName pool={pool} /></td>
                    <td className="px-3 py-3.5"><DexTag name={pool.dexName} /></td>
                    <td className="px-3 py-3.5 text-right font-medium text-zinc-100 tabular-nums">{formatPrice(pool.priceUsd)}</td>
                    <td className="px-3 py-3.5 text-right"><ChangeBadge value={pool.change24h} /></td>
                    <td className="px-3 py-3.5 text-right text-zinc-300 tabular-nums">{formatCompactUsd(pool.volume24hUsd)}</td>
                    <td className="py-3.5 pl-3 pr-5 text-right text-zinc-300 tabular-nums">{formatCompactUsd(pool.liquidityUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-line-soft md:hidden">
            {pools.map((pool) => (
              <li key={pool.address} className="px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <PoolName pool={pool} />
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-medium text-zinc-100 tabular-nums">{formatPrice(pool.priceUsd)}</p>
                    <div className="mt-1"><ChangeBadge value={pool.change24h} /></div>
                  </div>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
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
        </Card>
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
        className="-my-2.5 inline-block py-2.5 font-medium text-zinc-100 hover:text-white hover:underline hover:decoration-zinc-600 hover:underline-offset-4"
        title={`${pool.name} on GeckoTerminal`}
      >
        {pool.name}
      </a>
      {!pool.pairedWith.listed ? (
        <span className="mt-1.5 block w-fit">
          <Badge tone="unlisted">Paired with unlisted token ({pool.pairedWith.symbol})</Badge>
        </span>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------------- */

export function TokenDetailsSkeleton() {
  const bar = skeletonClass;
  return (
    <div className="flex flex-col gap-8" aria-busy aria-label="Loading token details">
      <Card className="p-5 sm:p-6">
        <div className="flex items-center gap-3.5">
          <div className={`h-12 w-12 rounded-full ${bar}`} />
          <div className="space-y-2">
            <div className={`h-5 w-36 ${bar}`} />
            <div className={`h-3.5 w-24 ${bar}`} />
          </div>
        </div>
        <div className={`mt-6 h-11 w-56 ${bar}`} />
        <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line-soft pt-5 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="space-y-2">
              <div className={`h-3 w-20 ${bar}`} />
              <div className={`h-5 w-24 ${bar}`} />
            </div>
          ))}
        </div>
      </Card>
      <Card className="h-40" />
      <Card className="p-5">
        <div className={`h-4 w-28 ${bar}`} />
        {Array.from({ length: 5 }, (_, i) => <div key={i} className={`mt-4 h-8 ${bar}`} />)}
      </Card>
    </div>
  );
}
