import type { Metadata } from "next";
import { DashboardLink, SiteFooter, SiteHeader } from "@/components/site-chrome";
import { WatchlistView } from "@/components/watchlist-view";

export const metadata: Metadata = {
  title: "Watchlist — CryptoScope",
  description: "Your saved Solana tokens with live prices from the CoinGecko API.",
};

/**
 * Static shell; the list itself is read from this browser's localStorage and
 * priced through /api/watchlist after the page loads.
 */
export default function WatchlistPage() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-6 sm:px-6 sm:py-10">
      <SiteHeader current="watchlist" actions={<DashboardLink />} />

      <main className="mt-8 flex flex-col gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">Watchlist</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Tokens you&apos;ve saved in this browser, with current prices.
          </p>
        </div>
        <WatchlistView />
      </main>

      <SiteFooter />
    </div>
  );
}
