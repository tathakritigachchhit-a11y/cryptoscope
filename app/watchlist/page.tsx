import type { Metadata } from "next";
import { DashboardLink, SiteShell } from "@/components/site-chrome";
import { WatchlistView } from "@/components/watchlist-view";

export const metadata: Metadata = {
  title: "Watchlist — CryptoScope",
  description: "Your saved Solana tokens with live prices from the CoinGecko API.",
};

/**
 * Static shell; the list itself is read from this browser's localStorage and
 * priced through /api/watchlist after the page loads. The view renders the
 * page heading so it can show the saved count and refresh controls.
 */
export default function WatchlistPage() {
  return (
    <SiteShell current="watchlist">
      <DashboardLink />
      <WatchlistView />
    </SiteShell>
  );
}
