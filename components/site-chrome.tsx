import Link from "next/link";
import type { ReactNode } from "react";
import { BrandSymbol, BrandWordmark } from "./brand";
import { WatchlistNavLink } from "./watchlist-nav-link";

/**
 * Header shared by every page: brand on the left, the Watchlist link and any
 * page-specific actions on the right. On the dashboard the brand is the page
 * heading; elsewhere it links back to the dashboard.
 */
export function SiteHeader({
  home = false,
  current,
  actions,
}: {
  home?: boolean;
  /** Marks the matching nav link as the current page. */
  current?: "watchlist";
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      {home ? (
        <div className="flex items-center gap-3">
          <BrandSymbol />
          <div>
            <h1 className="text-lg font-semibold tracking-tight">
              <BrandWordmark />
            </h1>
            <p className="text-xs text-zinc-500">Solana market dashboard</p>
          </div>
        </div>
      ) : (
        <Link href="/" className="flex items-center gap-3" aria-label="CryptoScope dashboard">
          <BrandSymbol />
          <span className="text-lg font-semibold tracking-tight">
            <BrandWordmark />
          </span>
        </Link>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <WatchlistNavLink active={current === "watchlist"} />
        {actions}
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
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
  );
}

/** "← Dashboard" link used in sub-page headers. */
export function DashboardLink() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm text-zinc-400 transition hover:text-zinc-100"
    >
      <span aria-hidden>←</span> Dashboard
    </Link>
  );
}
