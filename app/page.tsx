import { Suspense } from "react";
import { RefreshButton } from "@/components/refresh-button";
import { SolPriceSkeleton, TrendingPoolsSkeleton } from "@/components/skeletons";
import { SolPriceCard } from "@/components/sol-price-card";
import { TrendingPools } from "@/components/trending-pools";

export default function Home() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#9945FF] via-[#6d6cf7] to-[#14F195] shadow-[0_0_24px_-4px_rgba(153,69,255,0.6)]"
          />
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-white">CryptoScope</h1>
            <p className="text-xs text-zinc-500">Solana market dashboard</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-1.5 text-xs text-zinc-500 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Data cached ~60s
          </span>
          <RefreshButton />
        </div>
      </header>

      <main className="mt-8 flex flex-col gap-6">
        <Suspense fallback={<SolPriceSkeleton />}>
          <SolPriceCard />
        </Suspense>
        <Suspense fallback={<TrendingPoolsSkeleton />}>
          <TrendingPools />
        </Suspense>
      </main>

      <footer className="mt-auto pt-10 text-xs text-zinc-500">
        Data provided by{" "}
        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noopener noreferrer"
          className="text-zinc-300 underline decoration-white/20 underline-offset-4 hover:text-white"
        >
          CoinGecko
        </a>{" "}
        (free Demo API). Not financial advice.
      </footer>
    </div>
  );
}
