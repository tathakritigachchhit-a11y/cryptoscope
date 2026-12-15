import { getSolPrice, type SolPrice } from "@/lib/coingecko";
import { formatCompactUsd, formatPrice, formatTimeUtc } from "@/lib/format";
import { ChangeBadge } from "./change-badge";
import { ErrorCard, errorMessage } from "./error-card";

export async function SolPriceCard() {
  let sol: SolPrice;
  try {
    sol = await getSolPrice();
  } catch (error) {
    return <ErrorCard title="Couldn't load the SOL price" message={errorMessage(error)} />;
  }

  return (
    <section className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.025] p-5 sm:p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-gradient-to-br from-violet-500/20 to-emerald-400/10 blur-3xl"
      />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#9945FF] to-[#14F195] text-xs font-bold text-black">
              SOL
            </span>
            <div>
              <p className="text-sm font-medium text-zinc-200">Solana</p>
              <p className="text-xs text-zinc-500">SOL / USD</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-baseline gap-3">
            <p className="font-mono text-4xl font-semibold tracking-tight text-white tabular-nums sm:text-5xl">
              {formatPrice(sol.usd)}
            </p>
            <ChangeBadge value={sol.change24h} size="lg" />
            <span className="text-xs text-zinc-500">24h</span>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:min-w-[360px]">
          <Stat label="Market cap" value={formatCompactUsd(sol.marketCapUsd)} />
          <Stat label="24h volume" value={formatCompactUsd(sol.volume24hUsd)} />
        </dl>
      </div>
      <p className="relative mt-5 text-xs text-zinc-500">
        CoinGecko last updated{" "}
        {sol.lastUpdatedAt ? formatTimeUtc(sol.lastUpdatedAt * 1000) : "—"} · fetched{" "}
        {formatTimeUtc(sol.fetchedAt)}
      </p>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-black/20 px-4 py-3">
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className="mt-1 font-mono text-lg font-medium text-zinc-100 tabular-nums">{value}</dd>
    </div>
  );
}
