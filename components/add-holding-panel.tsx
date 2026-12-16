"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPrice } from "@/lib/format";
import { PORTFOLIO_MAX } from "@/lib/portfolio";
import { usePortfolio } from "@/lib/portfolio-store";
import type { WatchlistToken } from "@/lib/watchlist-data";
import { HoldingForm } from "./holding-form";
import { TokenCell } from "./token-cell";
import { buttonClass, Card } from "./ui";

/**
 * Quantity and price form for the token picked in the add flow. The token's
 * identity and current price come from the server (CoinGecko); the holding is
 * saved only in this browser. If the token is already held, the form edits it.
 */
export function AddHoldingPanel({ token }: { token: WatchlistToken }) {
  const { state, save } = usePortfolio();
  const [saved, setSaved] = useState<"added" | "updated" | null>(null);
  const existing = state.status === "ready" ? state.holdings.find((h) => h.address === token.address) : undefined;

  return (
    <Card as="section" aria-label="Add holding" data-testid="add-holding" className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-white">
            {saved ? "Saved" : existing ? `Update your ${token.symbol} holding` : `Add ${token.symbol}`}
          </h2>
          <p className="mt-0.5 text-sm text-zinc-500">
            Current price {formatPrice(token.priceUsd)}
            {token.priceUsd === null ? " (CoinGecko doesn't report one right now)" : ""}
          </p>
        </div>
        <Link href="/portfolio" scroll={false} className={`${buttonClass.ghost} h-9 px-2.5`}>
          Close
        </Link>
      </div>

      <div className="mt-4 rounded-lg border border-line-soft bg-canvas/60 px-3 py-2.5">
        <TokenCell token={token} />
      </div>

      {saved ? (
        <div data-testid="add-holding-saved" className="mt-5 flex flex-col gap-4">
          <p role="status" className="text-sm text-zinc-300">
            {saved === "added" ? `${token.symbol} was added to your portfolio.` : `Your ${token.symbol} holding was updated.`}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href="/portfolio?add=1" scroll={false} className={buttonClass.secondary}>
              Add another token
            </Link>
            <Link href="/portfolio" scroll={false} className={buttonClass.primary} data-testid="add-holding-done">
              View portfolio
            </Link>
          </div>
        </div>
      ) : state.status === "loading" ? null : state.status === "unavailable" ? (
        <p role="alert" className="mt-5 text-sm text-zinc-300">
          This browser is blocking local storage, so the holding can&apos;t be saved here.
        </p>
      ) : (
        <div className="mt-5">
          {existing ? (
            <p className="mb-4 text-sm text-zinc-400">
              {token.symbol} is already in your portfolio. Saving replaces its quantity and average price.
            </p>
          ) : null}
          <HoldingForm
            key={existing ? "edit" : "add"}
            symbol={token.symbol}
            currentPriceUsd={token.priceUsd}
            initial={existing}
            submitLabel={existing ? "Save changes" : "Add to portfolio"}
            onSubmit={(amounts) => {
              const outcome = save(token, amounts);
              if (outcome === "added" || outcome === "updated") {
                setSaved(outcome);
                return null;
              }
              if (outcome === "full") return `Your portfolio is full (${PORTFOLIO_MAX} holdings). Remove one to add another.`;
              return "Couldn't save in this browser. Check that site data is allowed.";
            }}
          />
        </div>
      )}
    </Card>
  );
}
