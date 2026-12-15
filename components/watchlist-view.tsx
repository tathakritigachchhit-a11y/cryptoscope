"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { CoinGeckoErrorCode } from "@/lib/coingecko";
import { formatPrice, formatTimeUtc } from "@/lib/format";
import { WATCHLIST_MAX, type WatchlistEntry } from "@/lib/watchlist";
import type { WatchlistData, WatchlistToken } from "@/lib/watchlist-data";
import { useWatchlist } from "@/lib/watchlist-store";
import { ChangeBadge } from "./change-badge";
import { ErrorCard } from "./error-card";
import { shortAddress, TokenCell } from "./token-cell";
import { CommunityLogoNote } from "./token-logo";

const panel = "rounded-2xl border border-white/[0.07] bg-white/[0.025]";
const bar = "animate-pulse rounded-md bg-white/[0.06]";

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

  if (state.status === "loading") return <WatchlistSkeleton rows={3} />;
  if (state.status === "unavailable") {
    return (
      <div role="alert" className={`${panel} px-5 py-6 text-sm text-zinc-300`}>
        This browser is blocking local storage, so CryptoScope can&apos;t keep a watchlist here.
        Allow site data for this site (or leave private browsing) and reload.
      </div>
    );
  }
  if (entries.length === 0) return <EmptyWatchlist />;

  const data = loaded?.data ?? null;
  const error = settled ? (loaded?.error ?? null) : null;
  const retry = () => setRefresh((n) => n + 1);

  // Failed with nothing to show: error card, plus the saved tokens so they
  // can still be opened or removed.
  if (error && !data) {
    return (
      <div className="flex flex-col gap-4">
        <ErrorCard title="Couldn't load watchlist prices" code={error} />
        <div>
          <button type="button" onClick={retry} className={buttonClass}>
            Try again
          </button>
        </div>
        <SavedList entries={entries} onRemove={remove} />
      </div>
    );
  }

  const byAddress = new Map((data?.tokens ?? []).map((t) => [t.address, t]));
  const missing = new Set(data?.missing ?? []);
  const fetchedFor = new Set(loaded?.dataAddresses ?? []);
  const loading = needsFetch;
  const rows = entries.map(({ address, ...rest }) => {
    const entry = { address, ...rest };
    const token = byAddress.get(address) ?? null;
    const rowState: RowState = token
      ? "ok"
      : fetchedFor.has(address) && missing.has(address)
        ? "missing"
        : error
          ? "unavailable"
          : "loading";
    return { entry, token, state: rowState };
  });

  return (
    <section className={panel} aria-label="Watchlist" aria-busy={loading}>
      <div className="flex flex-wrap items-end justify-between gap-3 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold text-white">
            Your tokens
            <span className="ml-2 text-sm font-normal text-zinc-500">
              {entries.length}/{WATCHLIST_MAX}
            </span>
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Prices from CoinGecko&apos;s on-chain data. 24h change: CoinGecko market data for
            listed tokens; for unlisted tokens, their top pool when the token is its base token.
            &ldquo;—&rdquo; means not available.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {data ? <p className="text-xs text-zinc-500">Fetched {formatTimeUtc(data.fetchedAt)}</p> : null}
          <button
            type="button"
            onClick={retry}
            disabled={loading}
            className={buttonClass}
            data-testid="watchlist-refresh"
          >
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden>
              <path d="M16.5 10a6.5 6.5 0 1 1-1.9-4.6M16.5 3.5v3.5H13" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {loading ? "Loading…" : "Refresh prices"}
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="mx-5 mb-3 rounded-lg border border-rose-500/20 bg-rose-500/[0.05] px-3 py-2 text-xs text-rose-200">
          Couldn&apos;t refresh prices just now, so the figures below are from{" "}
          {data ? formatTimeUtc(data.fetchedAt) : "earlier"}. Please try again in a minute.
        </p>
      ) : null}
      {data?.marketChangeUnavailable ? (
        <p className="mx-5 mb-3 text-xs text-amber-200/80">
          CoinGecko&apos;s 24h market change couldn&apos;t be loaded this time; showing pool data where
          available.
        </p>
      ) : null}

      {/* Desktop / tablet table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-white/[0.06] text-left text-xs uppercase tracking-wider text-zinc-500">
              <th className="py-3 pl-5 pr-3 font-medium">Token</th>
              <th className="px-3 py-3 text-right font-medium">Price</th>
              <th className="px-3 py-3 text-right font-medium">24h</th>
              <th className="py-3 pl-3 pr-5 text-right font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.04]">
            {rows.map(({ entry, token, state: rowState }) => (
              <tr key={entry.address} data-testid="watchlist-row" data-state={rowState} className="transition hover:bg-white/[0.02]">
                <td className="py-3.5 pl-5 pr-3">
                  <RowToken entry={entry} token={token} state={rowState} />
                </td>
                <td className="px-3 py-3.5 text-right font-mono text-zinc-100 tabular-nums">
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
      <ul className="divide-y divide-white/[0.05] border-t border-white/[0.06] md:hidden">
        {rows.map(({ entry, token, state: rowState }) => (
          <li key={entry.address} data-testid="watchlist-card" data-state={rowState} className="px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <RowToken entry={entry} token={token} state={rowState} />
              <div className="shrink-0 text-right">
                <p className="font-mono text-sm text-zinc-100 tabular-nums">
                  <PriceValue token={token} state={rowState} />
                </p>
                <div className="mt-1">
                  <ChangeValue token={token} state={rowState} />
                </div>
              </div>
            </div>
            <div className="mt-2 flex justify-end">
              <RemoveButton entry={entry} onRemove={remove} />
            </div>
          </li>
        ))}
      </ul>

      {rows.some((r) => r.token?.logo?.source === "community") ? (
        <div className="border-t border-white/[0.06] px-5 py-3">
          <CommunityLogoNote />
        </div>
      ) : null}
      <p className="border-t border-white/[0.06] px-5 py-3 text-xs text-zinc-500">
        Saved in this browser only (localStorage). It isn&apos;t synced to other devices or browsers.
      </p>
    </section>
  );
}

type RowState = "ok" | "missing" | "unavailable" | "loading";

const buttonClass =
  "inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-sm font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.08] disabled:cursor-wait disabled:opacity-60";

function RowToken({ entry, token, state }: { entry: WatchlistEntry; token: WatchlistToken | null; state: RowState }) {
  if (token) return <TokenCell token={token} />;
  // No data (yet): show only what was saved, marked as such.
  return (
    <Link href={`/token/${entry.address}`} className="group flex min-w-0 items-center gap-3" aria-label={`View ${entry.symbol} details`}>
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-zinc-700 to-zinc-800 text-[10px] font-semibold text-zinc-200 ring-1 ring-white/10 ${state === "loading" ? "animate-pulse" : ""}`}
      >
        {entry.symbol.slice(0, 3).toUpperCase()}
      </span>
      <div className="min-w-0">
        <span className="font-medium text-zinc-100 group-hover:underline group-hover:decoration-white/30 group-hover:underline-offset-4">
          {entry.symbol}
        </span>
        <p className="max-w-[220px] truncate text-xs text-zinc-500">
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
  if (state === "loading") return <span className={`inline-block h-4 w-20 align-middle ${bar}`} aria-label="Loading price" />;
  return <>{formatPrice(token?.priceUsd ?? null)}</>;
}

function ChangeValue({ token, state }: { token: WatchlistToken | null; state: RowState }) {
  if (state === "loading") return <span className={`inline-block h-5 w-16 align-middle ${bar}`} aria-label="Loading 24h change" />;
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
      {change?.source === "pool" ? <span className="text-[10px] text-zinc-500">top pool</span> : null}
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
      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-2.5 py-1 text-xs font-medium text-zinc-400 transition hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-200"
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
    <section className={panel} aria-label="Saved tokens">
      <p className="px-5 pt-4 text-xs text-zinc-500">Saved tokens (prices unavailable right now)</p>
      <ul className="divide-y divide-white/[0.05]">
        {entries.map((entry) => (
          <li key={entry.address} className="flex items-center justify-between gap-3 px-5 py-3">
            <RowToken entry={entry} token={null} state="unavailable" />
            <RemoveButton entry={entry} onRemove={onRemove} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function EmptyWatchlist() {
  return (
    <div className={`${panel} flex flex-col items-center px-5 py-12 text-center`} data-testid="watchlist-empty">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#8C5CFF]/15 text-[#B79CFF]">
        <svg viewBox="0 0 20 20" className="h-5 w-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="m10 2.8 2.2 4.5 5 .7-3.6 3.5.9 4.9L10 14.1l-4.5 2.3.9-4.9L2.8 8l5-.7L10 2.8Z" strokeLinejoin="round" />
        </svg>
      </span>
      <p className="mt-4 text-sm font-medium text-zinc-100">Your watchlist is empty</p>
      <p className="mt-1 max-w-sm text-sm text-zinc-500">
        Search for a Solana token, open it, and choose &ldquo;Add to Watchlist&rdquo;. Up to{" "}
        {WATCHLIST_MAX} tokens, saved in this browser.
      </p>
      <Link
        href="/"
        className="mt-5 inline-flex items-center rounded-lg bg-gradient-to-br from-[#9945FF] to-[#6d6cf7] px-4 py-2 text-sm font-medium text-white shadow-[0_0_20px_-6px_rgba(153,69,255,0.7)] transition hover:brightness-110"
      >
        Search tokens
      </Link>
    </div>
  );
}

export function WatchlistSkeleton({ rows }: { rows: number }) {
  return (
    <div aria-busy aria-label="Loading watchlist" className={`${panel} p-5`}>
      <div className={`h-4 w-32 ${bar}`} />
      <div className={`mt-2 h-3 w-72 max-w-full ${bar}`} />
      <div className="mt-5 space-y-4">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <div className={`h-8 w-8 rounded-full ${bar}`} />
            <div className={`h-3.5 w-40 ${bar}`} />
            <div className={`ml-auto h-3.5 w-20 ${bar}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
