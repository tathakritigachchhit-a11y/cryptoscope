"use client";

import Link from "next/link";
import { useState } from "react";
import { WATCHLIST_MAX } from "@/lib/watchlist";
import { useWatchlist } from "@/lib/watchlist-store";
import { buttonClass, StarIcon } from "./ui";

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
    <div className="flex flex-col gap-1.5 sm:items-end">
      <div className="flex flex-wrap items-center gap-2 max-sm:justify-center">
        <button
          type="button"
          onClick={toggle}
          disabled={!ready || full}
          aria-pressed={watched}
          data-testid="watchlist-toggle"
          className={`${watched ? `${buttonClass.secondary} border-accent/40 bg-accent/[0.12] text-white hover:border-accent/60 hover:bg-accent/[0.18]` : buttonClass.primary} whitespace-nowrap max-sm:basis-full`}
        >
          <StarIcon filled={watched} className={`h-4 w-4 ${watched ? "text-accent-soft" : ""}`} />
          {watched ? "Remove from Watchlist" : "Add to Watchlist"}
        </button>
        {watched ? (
          <Link
            href="/watchlist"
            className={`${buttonClass.ghost} underline decoration-zinc-600 underline-offset-4`}
          >
            View watchlist
          </Link>
        ) : null}
      </div>
      <p aria-live="polite" className="min-h-4 text-xs text-zinc-500 sm:text-right">
        {note ?? message ?? ""}
      </p>
    </div>
  );
}
