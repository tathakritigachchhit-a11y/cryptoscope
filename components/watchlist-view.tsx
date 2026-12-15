"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { CoinGeckoErrorCode } from "@/lib/coingecko";
import { formatPrice, formatTimeUtc } from "@/lib/format";
import { WATCHLIST_MAX, type WatchlistEntry } from "@/lib/watchlist";
import type { WatchlistData, WatchlistToken } from "@/lib/watchlist-data";
import { useWatchlist } from "@/lib/watchlist-store";
import { ChangeBadge } from "./change-badge";
import { ErrorCard } from "./error-card";
import { shortAddress, TokenCell } from "./token-cell";
import { CommunityLogoNote } from "./token-logo";
import {
  buttonClass,
  Card,
  cardClass,
  RefreshIcon,
  rowHover,
  SectionHeader,
  skeletonClass,
  StarIcon,
  thClass,
} from "./ui";


type ApiResult = { ok: true; data: WatchlistData } | { ok: false; code: CoinGeckoErrorCode };

/**
 * Latest request outcome plus the last successful data, which stays on screen
 * if a later refresh fails. `requestKey` = the address set + refresh counter.
 */
type Loaded = {
  requestKey: string;
  error: CoinGeckoErrorCode | null;
  data: WatchlistData | null;
  /** Addresses `data` was fetched for, and the refresh counter at the time. */
  dataAddresses: string[];
  dataRefresh: number;
};

function isWatchlistData(value: unknown): value is WatchlistData {
  const d = value as WatchlistData | null;
  return Boolean(d && Array.isArray(d.tokens) && Array.isArray(d.missing) && typeof d.fetchedAt === "number");
}

async function fetchWatchlist(addresses: string[], signal: AbortSignal): Promise<ApiResult> {
  let body: unknown;
  try {
    const res = await fetch(`/api/watchlist?addresses=${addresses.join(",")}`, { signal, cache: "no-store" });
    body = await res.json();
  } catch (error) {
    if (signal.aborted) throw error;
    return { ok: false, code: "unavailable" };
  }
  const b = body as { ok?: unknown; data?: unknown; code?: unknown };
  if (b?.ok === true && isWatchlistData(b.data)) return { ok: true, data: b.data };
  const known: CoinGeckoErrorCode[] = ["missing_key", "unauthorized", "rate_limited", "not_found", "unavailable"];
  return { ok: false, code: known.includes(b?.code as CoinGeckoErrorCode) ? (b.code as CoinGeckoErrorCode) : "bad_response" };
}

/**
 * The watchlist page body. Saved tokens come from localStorage; prices come
 * from /api/watchlist (one request for the whole list, cached ~1 minute on
 * the server). Removing a token reuses the data already loaded.
 */
export function WatchlistView() {
  const { state, remove } = useWatchlist();
  const entries = useMemo(() => (state.status === "ready" ? state.entries : []), [state]);
  const addresses = useMemo(() => [...new Set(entries.map((e) => e.address))].sort(), [entries]);

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refresh, setRefresh] = useState(0);
  const requestKey = `${addresses.join(",")}#${refresh}`;

  // Already have fresh data for every saved address (e.g. after a removal)?
  const covered =
    loaded !== null &&
    loaded.error === null &&
    loaded.dataRefresh === refresh &&
    addresses.every((a) => loaded.dataAddresses.includes(a));
  const settled = loaded?.requestKey === requestKey;
  const needsFetch = addresses.length > 0 && !covered && !settled;

  useEffect(() => {
    if (!needsFetch) return;
    const controller = new AbortController();
    fetchWatchlist(addresses, controller.signal)
      .then((result) =>
        setLoaded((prev) =>
          result.ok
            ? { requestKey, error: null, data: result.data, dataAddresses: addresses, dataRefresh: refresh }
            : {
                requestKey,
                error: result.code,
                data: prev?.data ?? null,
                dataAddresses: prev?.dataAddresses ?? [],
                dataRefresh: prev?.dataRefresh ?? -1,
              },
        ),
      )
      .catch(() => {}); // aborted: a newer request replaced this one
    return () => controller.abort();
    // requestKey covers `addresses` and `refresh`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsFetch, requestKey]);

  const count = entries.length;

  if (state.status === "loading") {
    return (
      <>
        <WatchlistHeader count={null} />
        <WatchlistSkeleton rows={3} />
      </>
    );
  }
  if (state.status === "unavailable") {
    return (
      <>
        <WatchlistHeader count={null} />
        <div role="alert" className={`${cardClass} px-5 py-6 text-sm leading-relaxed text-zinc-300`}>
          This browser is blocking local storage, so CryptoScope can&apos;t keep a watchlist here.
          Allow site data for this site (or leave private browsing) and reload.
        </div>
      </>
    );
  }
  if (count === 0) {
    return (
      <>
        <WatchlistHeader count={0} />
        <EmptyWatchlist />
      </>
    );
  }

  const data = loaded?.data ?? null;
  const error = settled ? (loaded?.error ?? null) : null;
  const retry = () => setRefresh((n) => n + 1);

  // Failed with nothing to show: error card, plus the saved tokens so they
  // can still be opened or removed.
  if (error && !data) {
    return (
      <>
        <WatchlistHeader count={count} />
        <div className="flex flex-col gap-4">
          <ErrorCard title="Couldn't load watchlist prices" code={error} />
          <div>
            <button type="button" onClick={retry} className={buttonClass.secondary}>
              <RefreshIcon />
              Try again
            </button>
          </div>
          <SavedList entries={entries} onRemove={remove} />
        </div>
      </>
    );
  }

  const byAddress = new Map((data?.tokens ?? []).map((t) => [t.address, t]));
  const missing = new Set(data?.missing ?? []);
  const fetchedFor = new Set(loaded?.dataAddresses ?? []);
  const loading = needsFetch;
  const rows = entries.map((entry) => {
    const token = byAddress.get(entry.address) ?? null;
    const rowState: RowState = token
      ? "ok"
      : fetchedFor.has(entry.address) && missing.has(entry.address)
        ? "missing"
        : error
          ? "unavailable"
          : "loading";
    return { entry, token, state: rowState };
  });

  return (
    <>
      <WatchlistHeader
        count={count}
        meta={
          <>
            {data ? <span className="max-sm:hidden">Fetched {formatTimeUtc(data.fetchedAt)}</span> : null}
            <button
              type="button"
              onClick={retry}
              disabled={loading}
              className={`${buttonClass.secondary} disabled:cursor-wait`}
              data-testid="watchlist-refresh"
            >
              <RefreshIcon spinning={loading} />
              {loading ? "Loading…" : "Refresh prices"}
            </button>
          </>
        }
      />

      {error ? (
        <p role="alert" className="mb-3 rounded-lg border border-down/25 bg-down/[0.05] px-3.5 py-2.5 text-sm text-red-200">
          Couldn&apos;t refresh prices just now, so the figures below are from{" "}
          {data ? formatTimeUtc(data.fetchedAt) : "earlier"}. Please try again in a minute.
        </p>
      ) : null}
      {data?.marketChangeUnavailable ? (
        <p className="mb-3 text-sm text-amber-200/80">
          CoinGecko&apos;s 24h market change couldn&apos;t be loaded this time; showing pool data where
          available.
        </p>
      ) : null}

      <Card as="section" aria-label="Watchlist" aria-busy={loading} className="overflow-hidden">
        {/* Desktop / tablet table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line-soft text-left">
                <th className={`py-3 pl-5 pr-3 ${thClass}`}>Token</th>
                <th className={`px-3 py-3 text-right ${thClass}`}>Price</th>
                <th className={`px-3 py-3 text-right ${thClass}`}>24h</th>
                <th className={`w-px py-3 pl-3 pr-5 text-right ${thClass}`}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {rows.map(({ entry, token, state: rowState }) => (
                <tr key={entry.address} data-testid="watchlist-row" data-state={rowState} className={rowHover}>
                  <td className="py-3.5 pl-5 pr-3">
                    <RowToken entry={entry} token={token} state={rowState} />
                  </td>
                  <td className="px-3 py-3.5 text-right font-medium text-zinc-100 tabular-nums">
                    <PriceValue token={token} state={rowState} />
                  </td>
                  <td className="px-3 py-3.5 text-right">
                    <ChangeValue token={token} state={rowState} />
                  </td>
                  <td className="py-3.5 pl-3 pr-5 text-right">
                    <RemoveButton entry={entry} onRemove={remove} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <ul className="divide-y divide-line-soft md:hidden">
          {rows.map(({ entry, token, state: rowState }) => (
            <li
              key={entry.address}
              data-testid="watchlist-card"
              data-state={rowState}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 px-4 py-4"
            >
              <RowToken entry={entry} token={token} state={rowState} />
              <div className="text-right">
                <p className="text-sm font-medium text-zinc-100 tabular-nums">
                  <PriceValue token={token} state={rowState} />
                </p>
                <div className="mt-1">
                  <ChangeValue token={token} state={rowState} />
                </div>
              </div>
              <div className="col-span-2 flex justify-end">
                <RemoveButton entry={entry} onRemove={remove} />
              </div>
            </li>
          ))}
        </ul>

        {rows.some((r) => r.token?.logo?.source === "community") ? (
          <div className="border-t border-line-soft px-4 py-3 sm:px-5">
            <CommunityLogoNote />
          </div>
        ) : null}
        <p className="border-t border-line-soft px-4 py-3 text-xs leading-relaxed text-zinc-500 sm:px-5">
          24h change: CoinGecko market data for listed tokens; for unlisted tokens, their top pool
          when the token is its base token. &ldquo;—&rdquo; means not available. Saved in this
          browser only (localStorage); not synced to other devices.
        </p>
      </Card>
      {data ? (
        <p className="mt-3 text-xs text-zinc-500 sm:hidden">Fetched {formatTimeUtc(data.fetchedAt)}</p>
      ) : null}
    </>
  );
}

type RowState = "ok" | "missing" | "unavailable" | "loading";

/** Page heading with the saved count; `meta` holds the refresh controls. */
function WatchlistHeader({ count, meta }: { count: number | null; meta?: ReactNode }) {
  return (
    <SectionHeader
      as="h1"
      title={
        <span className="flex items-center gap-3">
          Watchlist
          {count !== null ? (
            <span
              className="rounded-md border border-line bg-raised px-2 py-0.5 text-sm font-medium tabular-nums text-zinc-300"
              aria-label={`${count} of ${WATCHLIST_MAX} tokens`}
            >
              {count}/{WATCHLIST_MAX}
            </span>
          ) : null}
        </span>
      }
      description="Tokens you've saved in this browser, with current prices from CoinGecko."
      meta={meta}
    />
  );
}

function RowToken({ entry, token, state }: { entry: WatchlistEntry; token: WatchlistToken | null; state: RowState }) {
  if (token) return <TokenCell token={token} />;
  // No data (yet): show only what was saved, marked as such.
  return (
    <Link
      href={`/token/${entry.address}`}
      className="group flex min-w-0 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
      aria-label={`View ${entry.symbol} details`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-raised text-[11px] font-semibold text-zinc-300 ring-1 ring-line ${state === "loading" ? "animate-pulse" : ""}`}
      >
        {entry.symbol.slice(0, 3).toUpperCase()}
      </span>
      <div className="min-w-0">
        <span className="block truncate font-medium text-zinc-100 group-hover:text-white">
          {entry.symbol}
        </span>
        <p className="mt-0.5 max-w-[240px] truncate text-xs text-zinc-500">
          {state === "missing"
            ? "No data from CoinGecko for this address"
            : state === "unavailable"
              ? "Price unavailable right now"
              : entry.name}{" "}
          ·{" "}
          <span className="font-mono" title={entry.address}>{shortAddress(entry.address)}</span>
        </p>
      </div>
    </Link>
  );
}

function PriceValue({ token, state }: { token: WatchlistToken | null; state: RowState }) {
  if (state === "loading") return <span className={`inline-block h-4 w-20 align-middle ${skeletonClass}`} aria-label="Loading price" />;
  return <>{formatPrice(token?.priceUsd ?? null)}</>;
}

function ChangeValue({ token, state }: { token: WatchlistToken | null; state: RowState }) {
  if (state === "loading") return <span className={`inline-block h-6 w-16 align-middle ${skeletonClass}`} aria-label="Loading 24h change" />;
  const change = token?.change24h ?? null;
  const source =
    change?.source === "market"
      ? "24h change from CoinGecko market data"
      : change?.source === "pool"
        ? `24h change of the top pool${change.poolName ? ` (${change.poolName})` : ""}`
        : "24h change not available for this token";
  return (
    <span title={source} data-change-source={change?.source ?? "none"} className="inline-flex flex-col items-end gap-0.5">
      <ChangeBadge value={change?.value ?? null} />
      {change?.source === "pool" ? <span className="text-xs text-zinc-500">top pool</span> : null}
    </span>
  );
}

function RemoveButton({ entry, onRemove }: { entry: WatchlistEntry; onRemove: (address: string) => boolean }) {
  return (
    <button
      type="button"
      onClick={() => onRemove(entry.address)}
      aria-label={`Remove ${entry.symbol} from watchlist`}
      data-testid="watchlist-remove"
      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-zinc-400 outline-none transition-colors hover:border-down/40 hover:bg-down/10 hover:text-red-200 focus-visible:ring-2 focus-visible:ring-accent/50"
    >
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5" aria-hidden>
        <path d="M5 5l10 10M15 5 5 15" strokeLinecap="round" />
      </svg>
      Remove
    </button>
  );
}

/** Shown with the error card: saved tokens can still be opened or removed. */
function SavedList({ entries, onRemove }: { entries: WatchlistEntry[]; onRemove: (address: string) => boolean }) {
  return (
    <Card as="section" aria-label="Saved tokens">
      <p className="px-4 pt-4 text-xs text-zinc-500 sm:px-5">Saved tokens (prices unavailable right now)</p>
      <ul className="divide-y divide-line-soft">
        {entries.map((entry) => (
          <li key={entry.address} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <RowToken entry={entry} token={null} state="unavailable" />
            <RemoveButton entry={entry} onRemove={onRemove} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function EmptyWatchlist() {
  return (
    <Card className="flex flex-col items-center px-6 py-14 text-center" data-testid="watchlist-empty">
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-raised text-accent-soft">
        <StarIcon className="h-5 w-5" />
      </span>
      <p className="mt-4 text-base font-medium text-zinc-100">Your watchlist is empty</p>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-zinc-500">
        Search for a Solana token, open it, and choose &ldquo;Add to Watchlist&rdquo;. Up to{" "}
        {WATCHLIST_MAX} tokens, saved in this browser.
      </p>
      <Link href="/" className={`${buttonClass.primary} mt-6`}>
        Search tokens
      </Link>
    </Card>
  );
}

export function WatchlistSkeleton({ rows }: { rows: number }) {
  return (
    <Card aria-busy aria-label="Loading watchlist" className="divide-y divide-line-soft">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-4 sm:px-5">
          <div className={`h-9 w-9 rounded-full ${skeletonClass}`} />
          <div className="space-y-2">
            <div className={`h-3.5 w-28 ${skeletonClass}`} />
            <div className={`h-3 w-40 ${skeletonClass}`} />
          </div>
          <div className={`ml-auto h-3.5 w-20 ${skeletonClass}`} />
        </div>
      ))}
    </Card>
  );
}
