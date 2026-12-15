"use client";

import Link from "next/link";
import { useWatchlist } from "@/lib/watchlist-store";

/**
 * Header link to /watchlist with the number of saved tokens (after hydration).
 * `active` comes from the page rather than usePathname(), which would block
 * prerendering of dynamic routes such as /token/[address].
 */
export function WatchlistNavLink({ active = false }: { active?: boolean }) {
  const { state } = useWatchlist();
  const count = state.status === "ready" ? state.entries.length : null;

  return (
    <Link
      href="/watchlist"
      aria-current={active ? "page" : undefined}
      data-testid="watchlist-nav"
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
        active
          ? "border-[#8C5CFF]/40 bg-[#8C5CFF]/15 text-violet-100"
          : "border-white/10 bg-white/[0.04] text-zinc-200 hover:border-white/20 hover:bg-white/[0.08]"
      }`}
    >
      <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="m10 2.8 2.2 4.5 5 .7-3.6 3.5.9 4.9L10 14.1l-4.5 2.3.9-4.9L2.8 8l5-.7L10 2.8Z" strokeLinejoin="round" />
      </svg>
      Watchlist
      {count ? (
        <span className="rounded-md bg-white/10 px-1.5 py-px font-mono text-xs tabular-nums text-zinc-100">
          <span className="sr-only">(</span>
          {count}
          <span className="sr-only"> tokens)</span>
        </span>
      ) : null}
    </Link>
  );
}
