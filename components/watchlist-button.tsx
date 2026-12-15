"use client";

import Link from "next/link";
import { useState } from "react";
import { WATCHLIST_MAX } from "@/lib/watchlist";
import { useWatchlist } from "@/lib/watchlist-store";

/**
 * Add/remove toggle on the token page. Uses the name and symbol already on
 * the page, so it makes no API request.
 */
export function WatchlistButton({
  address,
  symbol,
  name,
}: {
  address: string;
  symbol: string;
  name: string;
}) {
  const { state, add, remove } = useWatchlist();
  const [message, setMessage] = useState<string | null>(null);

  const ready = state.status === "ready";
  const watched = ready && state.entries.some((e) => e.address === address);
  const full = ready && !watched && state.entries.length >= WATCHLIST_MAX;

  function toggle() {
    if (watched) {
      setMessage(remove(address) ? "Removed from your watchlist." : "Couldn't update the watchlist in this browser.");
      return;
    }
    const outcome = add({ address, symbol, name });
    setMessage(
      outcome === "added"
        ? "Added to your watchlist."
        : outcome === "full"
          ? `Your watchlist is full (${WATCHLIST_MAX} tokens). Remove one to add another.`
          : "Couldn't save to the watchlist in this browser.",
    );
  }

  const note =
    state.status === "unavailable"
      ? "This browser is blocking local storage, so the watchlist can't be saved."
      : full
        ? `Watchlist full (${WATCHLIST_MAX} tokens).`
        : null;

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <div className="flex items-center gap-3">
        {watched ? (
          <Link href="/watchlist" className="text-xs text-zinc-400 underline decoration-white/20 underline-offset-4 hover:text-zinc-100">
            View watchlist
          </Link>
        ) : null}
        <button
          type="button"
          onClick={toggle}
          disabled={!ready || full}
          aria-pressed={watched}
          data-testid="watchlist-toggle"
          className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
            watched
              ? "border-[#8C5CFF]/40 bg-[#8C5CFF]/15 text-violet-100 hover:bg-[#8C5CFF]/25"
              : "border-white/10 bg-white/[0.04] text-zinc-200 hover:border-white/20 hover:bg-white/[0.08]"
          }`}
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden fill={watched ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6">
            <path
              d="m10 2.8 2.2 4.5 5 .7-3.6 3.5.9 4.9L10 14.1l-4.5 2.3.9-4.9L2.8 8l5-.7L10 2.8Z"
              strokeLinejoin="round"
            />
          </svg>
          {watched ? "Remove from Watchlist" : "Add to Watchlist"}
        </button>
      </div>
      <p aria-live="polite" className="min-h-4 text-xs text-zinc-500">
        {note ?? message ?? ""}
      </p>
    </div>
  );
}
