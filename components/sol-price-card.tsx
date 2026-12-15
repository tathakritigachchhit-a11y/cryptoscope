import { getSolPrice } from "@/lib/coingecko";
import { formatCompactUsd, formatPrice, formatTimeUtc } from "@/lib/format";
import { ChangeBadge } from "./change-badge";
import { ErrorCard } from "./error-card";
import { SolanaLogo } from "./solana-logo";
import { Card, Stat } from "./ui";

export async function SolPriceCard() {
  const result = await getSolPrice();
  if (!result.ok) {
    return <ErrorCard title="Couldn't load the SOL price" code={result.code} />;
  }
  const sol = result.data;

  return (
    <Card as="section" aria-label="Solana price" className="p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <SolanaLogo size={40} />
        <div className="min-w-0">
          <p className="text-base font-semibold leading-tight text-white">Solana</p>
          <p className="text-sm text-zinc-500">SOL / USD</p>
        </div>
        <span className="ml-auto hidden items-center gap-1.5 text-xs text-zinc-500 sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-up" aria-hidden />
          Cached ~60s
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="text-4xl font-semibold tracking-tight text-white tabular-nums sm:text-5xl">
          {formatPrice(sol.usd)}
        </p>
        <div className="flex items-center gap-2">
          <ChangeBadge value={sol.change24h} size="lg" />
          <span className="text-sm text-zinc-500">24h</span>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line-soft pt-5 lg:grid-cols-4">
        <Stat label="Market cap" value={formatCompactUsd(sol.marketCapUsd)} />
        <Stat label="24h volume" value={formatCompactUsd(sol.volume24hUsd)} />
        <Stat
          label="CoinGecko updated"
          size="sm"
          value={sol.lastUpdatedAt ? formatTimeUtc(sol.lastUpdatedAt * 1000) : "—"}
        />
        <Stat label="Fetched" size="sm" value={formatTimeUtc(sol.fetchedAt)} />
      </dl>
    </Card>
  );
}
