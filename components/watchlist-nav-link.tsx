"use client";

import Link from "next/link";
import { useWatchlist } from "@/lib/watchlist-store";
import { StarIcon } from "./ui";

/**
 * Header link to /watchlist with the number of saved tokens (after hydration).
 * `active` comes from the page rather than usePathname(), which would block
 * prerendering of dynamic routes such as /token/[address].
 * Below 380px wide the word "Watchlist" is visually hidden (still read by
 * screen readers) so the header stays on one row.
 */
export function WatchlistNavLink({ active = false }: { active?: boolean }) {
  const { state } = useWatchlist();
  const count = state.status === "ready" ? state.entries.length : null;

  return (
    <Link
      href="/watchlist"
      aria-current={active ? "page" : undefined}
      data-testid="watchlist-nav"
      className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-2.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/50 ${
        active
          ? "border-accent/40 bg-accent/[0.12] text-white"
          : "border-line bg-raised text-zinc-200 hover:border-zinc-600 hover:bg-white/[0.06] hover:text-white"
      }`}
    >
      <StarIcon filled={active} className={`h-4 w-4 ${active ? "text-accent-soft" : ""}`} />
      <span className="max-[379px]:sr-only">Watchlist</span>
      {count ? (
        <span className="min-w-5 rounded-md bg-accent/20 px-1.5 text-center text-xs font-semibold leading-5 tabular-nums text-accent-soft">
          <span className="sr-only">(</span>
          {count}
          <span className="sr-only"> tokens)</span>
        </span>
      ) : null}
    </Link>
  );
}
