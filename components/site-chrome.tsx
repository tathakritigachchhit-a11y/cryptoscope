import Link from "next/link";
import type { ReactNode } from "react";
import { BrandSymbol, BrandWordmark } from "./brand";
import { CompareIcon } from "./ui";
import { WatchlistNavLink } from "./watchlist-nav-link";

/**
 * Page frame shared by every page: a compact sticky header (brand on the
 * left, Compare, Watchlist and page actions on the right), the page content in a
 * centred column, and the footer.
 */
export function SiteShell({
  home = false,
  current,
  actions,
  children,
}: {
  home?: boolean;
  current?: "watchlist" | "compare";
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader home={home} current={current} actions={actions} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-14 pt-6 sm:px-6 sm:pt-10">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

/**
 * On the dashboard the brand is the page heading; elsewhere it links back to
 * the dashboard. Fits on one row down to 320px wide.
 */
export function SiteHeader({
  home = false,
  current,
  actions,
}: {
  home?: boolean;
  /** Marks the matching nav link as the current page. */
  current?: "watchlist" | "compare";
  actions?: ReactNode;
}) {
  const brand = (
    <>
      <BrandSymbol />
      <span className="min-w-0">
        {home ? (
          <h1 className="text-[17px] font-semibold leading-tight tracking-tight">
            <BrandWordmark />
          </h1>
        ) : (
          <span className="block text-[17px] font-semibold leading-tight tracking-tight">
            <BrandWordmark />
          </span>
        )}
        {home ? (
          <span className="hidden text-xs leading-tight text-zinc-500 sm:block">Solana market dashboard</span>
        ) : null}
      </span>
    </>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-line-soft bg-canvas/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        {home ? (
          <div className="flex min-w-0 items-center gap-2.5">{brand}</div>
        ) : (
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            aria-label="CryptoScope dashboard"
          >
            {brand}
          </Link>
        )}
        <nav aria-label="Main" className="flex shrink-0 items-center gap-2">
          <CompareNavLink active={current === "compare"} />
          <WatchlistNavLink active={current === "watchlist"} />
          {actions}
        </nav>
      </div>
    </header>
  );
}

/**
 * Header link to /compare. Shown from the sm breakpoint up: below it there
 * is no room next to Watchlist and Refresh at 320px, so phones reach the
 * comparison from the dashboard's Compare button instead.
 */
function CompareNavLink({ active }: { active: boolean }) {
  return (
    <Link
      href="/compare"
      aria-current={active ? "page" : undefined}
      data-testid="compare-nav"
      className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/50 max-sm:hidden ${
        active
          ? "border-accent/40 bg-accent/[0.12] text-white"
          : "border-line bg-raised text-zinc-200 hover:border-zinc-600 hover:bg-white/[0.06] hover:text-white"
      }`}
    >
      <CompareIcon className={`h-4 w-4 ${active ? "text-accent-soft" : ""}`} />
      Compare
    </Link>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line-soft">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>
          Data provided by{" "}
          <a
            href="https://www.coingecko.com/en/api"
            target="_blank"
            rel="noopener noreferrer"
            className="text-zinc-300 underline decoration-zinc-600 underline-offset-4 hover:text-white"
          >
            CoinGecko
          </a>{" "}
          (free Demo API).
        </p>
        <p>Not financial advice.</p>
      </div>
    </footer>
  );
}

/** Small "← Dashboard" link shown above sub-page content. */
export function DashboardLink() {
  return (
    <Link
      href="/"
      className="-ml-2 mb-4 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-zinc-400 outline-none transition-colors hover:text-zinc-100 focus-visible:ring-2 focus-visible:ring-accent/50"
    >
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden>
        <path d="M12 5 7 10l5 5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Dashboard
    </Link>
  );
}
