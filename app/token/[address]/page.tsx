import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BrandSymbol, BrandWordmark } from "@/components/brand";
import { RefreshButton } from "@/components/refresh-button";
import { TokenDetailsSkeleton, TokenDetailsView } from "@/components/token-details";

export const metadata: Metadata = {
  title: "Token details — CryptoScope",
  description: "Solana token price, liquidity and pools from the CoinGecko API.",
};

export default function TokenPage({ params }: PageProps<"/token/[address]">) {
  return (
    <TokenPageShell>
      {/* The address is request-time data, so it is read inside Suspense. */}
      <Suspense fallback={<TokenDetailsSkeleton />}>
        {params.then(({ address }) => (
          <TokenDetailsView address={address} />
        ))}
      </Suspense>
    </TokenPageShell>
  );
}

function TokenPageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-6 sm:px-6 sm:py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-3" aria-label="CryptoScope dashboard">
            <BrandSymbol />
            <span className="text-lg font-semibold tracking-tight">
              <BrandWordmark />
            </span>
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm text-zinc-400 transition hover:text-zinc-100"
          >
            <span aria-hidden>←</span> Dashboard
          </Link>
          <RefreshButton />
        </div>
      </header>

      <main className="mt-8">{children}</main>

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
