"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CoinGeckoErrorCode } from "@/lib/coingecko";
import {
  formatPercent,
  formatPrice,
  formatQuantity,
  formatSignedUsd,
  formatTimeUtc,
  formatUsd,
} from "@/lib/format";
import { PORTFOLIO_MAX, type Holding } from "@/lib/portfolio";
import { allocationSlices, computePortfolio, type HoldingRow } from "@/lib/portfolio-calc";
import { usePortfolio } from "@/lib/portfolio-store";
import { fetchTokenPrices } from "@/lib/token-prices";
import type { WatchlistData, WatchlistToken } from "@/lib/watchlist-data";
import { ChangeBadge } from "./change-badge";
import { ErrorCard } from "./error-card";
import { HoldingForm } from "./holding-form";
import { shortAddress, TokenCell } from "./token-cell";
import { CommunityLogoNote, TokenLogo } from "./token-logo";
import {
  buttonClass,
  Card,
  cardClass,
  PortfolioIcon,
  RefreshIcon,
  rowHover,
  SectionHeader,
  skeletonClass,
  thClass,
} from "./ui";

/** Latest request outcome plus the last good prices, kept if a refresh fails. */
type Loaded = {
  requestKey: string;
  error: CoinGeckoErrorCode | null;
  data: WatchlistData | null;
  dataAddresses: string[];
  dataRefresh: number;
};

/**
 * The portfolio page body. Holdings come from localStorage; current prices
 * from /api/watchlist (one request for all holdings, cached ~1 minute on the
 * server). Only mint addresses are sent: quantities and purchase prices stay
 * in the browser.
 */
export function PortfolioView() {
  const { state, edit, remove } = usePortfolio();
  const holdings = useMemo(() => (state.status === "ready" ? state.holdings : []), [state]);
  const addresses = useMemo(() => [...new Set(holdings.map((h) => h.address))].sort(), [holdings]);

  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refresh, setRefresh] = useState(0);
  const requestKey = `${addresses.join(",")}#${refresh}`;

  // Editing amounts or removing a holding needs no new prices.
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
    fetchTokenPrices(addresses, controller.signal)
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

  const data = loaded?.data ?? null;
  const tokens = useMemo(() => new Map((data?.tokens ?? []).map((t) => [t.address, t])), [data]);
  const prices = useMemo(() => new Map([...tokens].map(([a, t]) => [a, t.priceUsd])), [tokens]);
  const { rows, totals } = useMemo(() => computePortfolio(holdings, prices), [holdings, prices]);

  const [editing, setEditing] = useState<Holding | null>(null);
  const [removing, setRemoving] = useState<Holding | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (state.status === "loading") {
    return (
      <>
        <PortfolioHeader count={null} />
        <PortfolioSkeleton />
      </>
    );
  }
  if (state.status === "unavailable") {
    return (
      <>
        <PortfolioHeader count={null} />
        <div role="alert" className={`${cardClass} px-5 py-6 text-sm leading-relaxed text-zinc-300`}>
          This browser is blocking local storage, so CryptoScope can&apos;t keep a portfolio here.
          Allow site data for this site (or leave private browsing) and reload.
        </div>
      </>
    );
  }
  if (holdings.length === 0) {
    return (
      <>
        <PortfolioHeader count={0} />
        <EmptyPortfolio />
        <PrivacyNote />
      </>
    );
  }

  const error = settled ? (loaded?.error ?? null) : null;
  const loading = needsFetch && !error;
  const retry = () => setRefresh((n) => n + 1);
  const firstLoad = loading && data === null;

  return (
    <>
      <PortfolioHeader
        count={holdings.length}
        actions={
          <button
            type="button"
            onClick={retry}
            disabled={loading}
            data-testid="portfolio-refresh"
            className={`${buttonClass.secondary} disabled:cursor-wait`}
          >
            <RefreshIcon spinning={loading} />
            <span className="max-sm:sr-only">{loading ? "Loading…" : "Refresh prices"}</span>
          </button>
        }
      />

      <div className="flex flex-col gap-6">
        <p aria-live="polite" className="sr-only">{notice ?? ""}</p>
        {notice ? (
          <p data-testid="portfolio-notice" className="rounded-lg border border-line bg-raised px-4 py-2.5 text-sm text-zinc-300">
            {notice}
          </p>
        ) : null}

        {error && data === null ? (
          <div className="flex flex-col items-start gap-3">
            <ErrorCard title="Couldn't load current prices" code={error} />
            <button type="button" onClick={retry} className={buttonClass.secondary} data-testid="portfolio-retry">
              Try again
            </button>
          </div>
        ) : error ? (
          <p role="alert" data-testid="portfolio-stale" className="rounded-lg border border-amber-400/25 bg-amber-400/[0.05] px-4 py-2.5 text-sm text-amber-200/90">
            Couldn&apos;t refresh prices just now; showing prices fetched {formatTimeUtc(data!.fetchedAt)}.{" "}
            <button type="button" onClick={retry} className="underline underline-offset-4 hover:text-white">
              Try again
            </button>
          </p>
        ) : null}

        <Summary totals={totals} loading={firstLoad} fetchedAt={data?.fetchedAt ?? null} />
        {!firstLoad ? <Allocation rows={rows} /> : null}
        <Holdings
          rows={rows}
          tokens={tokens}
          loading={firstLoad}
          onEdit={setEditing}
          onRemove={setRemoving}
        />

        <div className="flex flex-col gap-2 text-xs leading-relaxed text-zinc-500">
          {rows.some((r) => tokens.get(r.holding.address)?.logo?.source === "community") ? <CommunityLogoNote /> : null}
          <p>
            Current prices are CoinGecko&apos;s on-chain USD prices (the same as each token&apos;s page).
            Value = quantity × current price; invested = quantity × average purchase price; unrealized
            P/L = value − invested. &ldquo;—&rdquo; means a figure isn&apos;t available.
          </p>
          <PrivacyNote inline />
        </div>
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing ? `Edit ${editing.symbol}` : ""}>
        {editing ? (
          <HoldingForm
            symbol={editing.symbol}
            currentPriceUsd={tokens.get(editing.address)?.priceUsd ?? null}
            initial={editing}
            submitLabel="Save changes"
            onCancel={() => setEditing(null)}
            onSubmit={(amounts) => {
              if (!edit(editing.address, amounts)) return "Couldn't save in this browser. Check that site data is allowed.";
              setNotice(`Updated ${editing.symbol}.`);
              setEditing(null);
              return null;
            }}
          />
        ) : null}
      </Modal>

      <Modal open={removing !== null} onClose={() => setRemoving(null)} title={removing ? `Remove ${removing.symbol}?` : ""}>
        {removing ? (
          <div className="flex flex-col gap-5" data-testid="remove-confirm">
            <p className="text-sm leading-relaxed text-zinc-400">
              This deletes your holding of{" "}
              <span className="font-medium text-zinc-200">
                {formatQuantity(removing.quantity)} {removing.symbol}
              </span>{" "}
              (average price {formatPrice(removing.avgPriceUsd)}) from this browser. It can&apos;t be undone.
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setRemoving(null)} className={buttonClass.secondary}>
                Cancel
              </button>
              <button
                type="button"
                data-testid="remove-confirm-button"
                onClick={() => {
                  const ok = remove(removing.address);
                  setNotice(ok ? `Removed ${removing.symbol}.` : "Couldn't update this browser's storage.");
                  setRemoving(null);
                }}
                className={`${buttonClass.primary} bg-down/90 hover:bg-down`}
              >
                Remove holding
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Header, summary, allocation                                         */
/* ------------------------------------------------------------------ */

export function PortfolioHeader({ count, actions }: { count: number | null; actions?: ReactNode }) {
  return (
    <SectionHeader
      as="h1"
      title={
        <span className="flex items-center gap-3">
          Portfolio
          {count !== null ? (
            <span
              data-testid="portfolio-count"
              aria-label={`${count} of ${PORTFOLIO_MAX} holdings`}
              className="rounded-md border border-line bg-raised px-2 py-0.5 text-sm font-medium tabular-nums text-zinc-300"
            >
              {count}/{PORTFOLIO_MAX}
            </span>
          ) : null}
        </span>
      }
      description="Track your Solana holdings at current CoinGecko prices. Saved only in this browser."
      meta={
        <>
          {actions}
          {count ? (
            <Link href="/portfolio?add=1" scroll={false} data-testid="portfolio-add" className={buttonClass.primary}>
              <span aria-hidden className="text-base leading-none">+</span>
              Add token
            </Link>
          ) : null}
        </>
      }
    />
  );
}

function Summary({
  totals,
  loading,
  fetchedAt,
}: {
  totals: ReturnType<typeof computePortfolio>["totals"];
  loading: boolean;
  fetchedAt: number | null;
}) {
  const pl = totals.plUsd;
  const tone = pl === null || pl === 0 ? "text-zinc-100" : pl > 0 ? "text-up" : "text-down";
  const unpriced = totals.holdingCount - totals.pricedCount;
  const bar = (w: string) => <span className={`mt-2 block h-7 ${w} ${skeletonClass}`} />;

  return (
    <Card as="section" aria-label="Portfolio summary" className="p-4 sm:p-5">
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-4">
        <div className="min-w-0">
          <dt className="text-xs text-zinc-500">Total value</dt>
          <dd data-testid="total-value" className="mt-1 truncate text-2xl font-semibold tabular-nums tracking-tight text-white sm:text-3xl">
            {loading ? bar("w-32") : formatUsd(totals.valueUsd)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-zinc-500">Total invested</dt>
          <dd data-testid="total-invested" className="mt-1 truncate text-2xl font-semibold tabular-nums tracking-tight text-zinc-200 sm:text-3xl">
            {formatUsd(totals.investedUsd)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-zinc-500">Unrealized P/L</dt>
          <dd data-testid="total-pl" className={`mt-1 truncate text-xl font-semibold tabular-nums sm:text-2xl ${tone}`}>
            {loading ? bar("w-24") : formatSignedUsd(pl)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-zinc-500">Unrealized P/L %</dt>
          <dd data-testid="total-pl-pct" className="mt-1.5">
            {loading ? bar("w-20") : <ChangeBadge value={totals.plPct} size="lg" />}
          </dd>
        </div>
      </dl>
      {!loading && (unpriced > 0 || fetchedAt) ? (
        <p data-testid="summary-note" className="mt-4 border-t border-line-soft pt-3 text-xs leading-relaxed text-zinc-500">
          {totals.pricedCount === 0
            ? "Current prices aren't available, so value and profit/loss can't be calculated. Total invested uses your own figures. "
            : unpriced > 0
              ? `Value and P/L cover ${totals.pricedCount} of ${totals.holdingCount} holdings: ${unpriced} without a current price ${unpriced === 1 ? "is" : "are"} left out (total invested includes ${unpriced === 1 ? "it" : "them"}). `
              : ""}
          {fetchedAt ? `Prices fetched ${formatTimeUtc(fetchedAt)}.` : null}
        </p>
      ) : null}
    </Card>
  );
}

function Allocation({ rows }: { rows: HoldingRow[] }) {
  const slices = allocationSlices(rows);
  const [hover, setHover] = useState<string | null>(null);
  if (slices.length === 0) return null;
  const pct = (s: number) => `${(s * 100).toFixed(s < 0.001 ? 2 : 1)}%`;

  return (
    <Card as="section" aria-label="Allocation" className="p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-white">Allocation</h2>
      <p className="mt-0.5 text-xs text-zinc-500">Share of current value. Holdings without a current price aren&apos;t included.</p>
      <div className="mt-4 flex h-3 w-full gap-[2px] overflow-hidden rounded-[4px]" data-testid="allocation-bar">
        {slices.map((s) => (
          <span
            key={s.key}
            role="img"
            aria-label={`${s.label}: ${pct(s.share)}, ${formatUsd(s.valueUsd)}`}
            title={`${s.label}: ${pct(s.share)} · ${formatUsd(s.valueUsd)}`}
            onPointerEnter={() => setHover(s.key)}
            onPointerLeave={() => setHover(null)}
            className={`h-full min-w-[3px] transition-opacity ${hover && hover !== s.key ? "opacity-40" : ""}`}
            style={{ flexGrow: s.share, flexBasis: 0, backgroundColor: s.color }}
          />
        ))}
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2" data-testid="allocation-legend">
        {slices.map((s) => (
          <li
            key={s.key}
            data-share={s.share}
            onPointerEnter={() => setHover(s.key)}
            onPointerLeave={() => setHover(null)}
            className={`flex min-h-8 min-w-0 items-center gap-2.5 rounded-md px-1.5 text-sm transition-colors ${hover === s.key ? "bg-white/[0.04]" : ""}`}
          >
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: s.color }} />
            <span className="min-w-0 flex-1 truncate">
              <span className="font-medium text-zinc-100">{s.label}</span>
              <span className="text-zinc-500"> · {s.name}</span>
            </span>
            <span className="shrink-0 tabular-nums text-zinc-300">{pct(s.share)}</span>
            <span className="w-20 shrink-0 text-right tabular-nums text-zinc-500 sm:w-24">{formatUsd(s.valueUsd)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Holdings                                                            */
/* ------------------------------------------------------------------ */

function Holdings({
  rows,
  tokens,
  loading,
  onEdit,
  onRemove,
}: {
  rows: HoldingRow[];
  tokens: Map<string, WatchlistToken>;
  loading: boolean;
  onEdit: (h: Holding) => void;
  onRemove: (h: Holding) => void;
}) {
  const price = (r: HoldingRow) => (loading ? <Pending /> : formatPrice(r.priceUsd));
  const value = (r: HoldingRow) => (loading ? <Pending /> : formatUsd(r.valueUsd));

  return (
    <Card as="section" aria-label="Holdings" className="overflow-hidden">
      <h2 className="border-b border-line-soft px-4 py-3 text-sm font-semibold text-white sm:px-5">Holdings</h2>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line-soft text-left">
              <th className={`py-3 pl-5 pr-3 ${thClass}`}>Token</th>
              <th className={`px-3 py-3 text-right ${thClass}`}>Quantity</th>
              <th className={`px-3 py-3 text-right ${thClass}`}>Avg price</th>
              <th className={`px-3 py-3 text-right ${thClass}`}>Price</th>
              <th className={`px-3 py-3 text-right ${thClass}`}>Value</th>
              <th className={`px-3 py-3 text-right ${thClass}`}>Unrealized P/L</th>
              <th className="py-3 pl-3 pr-5"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-soft">
            {rows.map((r) => (
              <tr key={r.holding.address} data-testid="holding-row" data-address={r.holding.address} className={rowHover}>
                <td className="py-3.5 pl-5 pr-3">
                  <Identity holding={r.holding} token={tokens.get(r.holding.address)} />
                </td>
                <td className="px-3 py-3.5 text-right tabular-nums text-zinc-200" data-col="quantity">{formatQuantity(r.holding.quantity)}</td>
                <td className="px-3 py-3.5 text-right tabular-nums" data-col="avg">
                  <span className="text-zinc-200">{formatPrice(r.holding.avgPriceUsd)}</span>
                  <span className="mt-0.5 block text-xs text-zinc-500">Invested {formatUsd(r.investedUsd)}</span>
                </td>
                <td className="px-3 py-3.5 text-right tabular-nums text-zinc-200" data-col="price">{price(r)}</td>
                <td className="px-3 py-3.5 text-right font-medium tabular-nums text-zinc-100" data-col="value">{value(r)}</td>
                <td className="px-3 py-3.5 text-right" data-col="pl">{loading ? <Pending /> : <PL row={r} />}</td>
                <td className="py-3.5 pl-3 pr-5">
                  <RowActions holding={r.holding} onEdit={onEdit} onRemove={onRemove} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile and tablet cards */}
      <ul className="divide-y divide-line-soft lg:hidden">
        {rows.map((r) => (
          <li key={r.holding.address} data-testid="holding-card" data-address={r.holding.address} className="px-4 py-4">
            <Identity holding={r.holding} token={tokens.get(r.holding.address)} />
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 pl-12 text-sm sm:grid-cols-3">
              <Cell label="Quantity" col="quantity">{formatQuantity(r.holding.quantity)}</Cell>
              <Cell label="Avg price" col="avg">{formatPrice(r.holding.avgPriceUsd)}</Cell>
              <Cell label="Current price" col="price">{price(r)}</Cell>
              <Cell label="Invested" col="invested">{formatUsd(r.investedUsd)}</Cell>
              <Cell label="Value" col="value" strong>{value(r)}</Cell>
              <Cell label="Unrealized P/L" col="pl">{loading ? <Pending /> : <PL row={r} />}</Cell>
            </dl>
            <div className="mt-3 pl-12">
              <RowActions holding={r.holding} onEdit={onEdit} onRemove={onRemove} wide />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Logo, symbol, listing badge, name and mint. Uses CoinGecko's data when loaded, else the saved labels. */
function Identity({ holding, token }: { holding: Holding; token: WatchlistToken | undefined }) {
  if (token) return <TokenCell token={token} />;
  return (
    <Link href={`/token/${holding.address}`} className="flex min-w-0 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/50">
      <TokenLogo logo={null} symbol={holding.symbol} size="md" />
      <div className="min-w-0">
        <span className="block truncate font-medium text-zinc-100">{holding.symbol}</span>
        <p className="mt-0.5 truncate text-xs text-zinc-500">
          {holding.name} · <span className="font-mono" title={holding.address}>{shortAddress(holding.address)}</span>
        </p>
      </div>
    </Link>
  );
}

function PL({ row }: { row: HoldingRow }) {
  if (row.plUsd === null) {
    return <span className="text-zinc-500" title="No current price">—</span>;
  }
  const tone = row.plUsd === 0 ? "text-zinc-300" : row.plUsd > 0 ? "text-up" : "text-down";
  return (
    <span className={`inline-flex flex-col items-end tabular-nums max-lg:items-start ${tone}`}>
      <span className="font-medium">{formatSignedUsd(row.plUsd)}</span>
      <span className="text-xs opacity-80" title={row.plPct === null ? "No cost basis (purchase price 0)" : undefined}>
        {formatPercent(row.plPct)}
      </span>
    </span>
  );
}

function Cell({ label, col, strong = false, children }: { label: string; col: string; strong?: boolean; children: ReactNode }) {
  return (
    <div className="min-w-0" data-col={col}>
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd className={`mt-0.5 truncate tabular-nums ${strong ? "font-medium text-zinc-100" : "text-zinc-200"}`}>{children}</dd>
    </div>
  );
}

function Pending() {
  return <span aria-label="Loading" className={`inline-block h-4 w-16 align-middle ${skeletonClass}`} />;
}

function RowActions({
  holding,
  onEdit,
  onRemove,
  wide = false,
}: {
  holding: Holding;
  onEdit: (h: Holding) => void;
  onRemove: (h: Holding) => void;
  wide?: boolean;
}) {
  return (
    <div className={`flex items-center gap-2 ${wide ? "" : "justify-end"}`}>
      <button
        type="button"
        onClick={() => onEdit(holding)}
        aria-label={`Edit ${holding.symbol} holding`}
        data-testid="holding-edit"
        className={`${buttonClass.secondary} h-9 px-3 ${wide ? "flex-1 sm:flex-none" : ""}`}
      >
        Edit
      </button>
      <button
        type="button"
        onClick={() => onRemove(holding)}
        aria-label={`Remove ${holding.symbol} holding`}
        data-testid="holding-remove"
        className={`${buttonClass.secondary} h-9 px-3 text-zinc-400 hover:border-down/50 hover:text-down ${wide ? "flex-1 sm:flex-none" : ""}`}
      >
        Remove
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dialog, empty state, notes, skeleton                                */
/* ------------------------------------------------------------------ */

/** Native modal dialog: focus is trapped and Escape closes it. */
function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(); // backdrop click
      }}
      aria-label={title}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-xl border border-line bg-surface p-0 text-zinc-100 shadow-2xl shadow-black/60 backdrop:bg-black/70"
    >
      {open ? (
        <div className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <div className="mt-4">{children}</div>
        </div>
      ) : null}
    </dialog>
  );
}

function EmptyPortfolio() {
  return (
    <Card data-testid="portfolio-empty" className="flex flex-col items-center px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-accent-soft">
        <PortfolioIcon className="h-6 w-6" />
      </span>
      <p className="mt-4 text-lg font-semibold text-zinc-100">Your portfolio is empty</p>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-zinc-500">
        Add the Solana tokens you hold with your quantity and average purchase price, and see their
        current value and unrealized profit or loss at live CoinGecko prices.
      </p>
      <Link href="/portfolio?add=1" scroll={false} data-testid="portfolio-add-empty" className={`${buttonClass.primary} mt-6`}>
        <span aria-hidden className="text-base leading-none">+</span>
        Add token
      </Link>
    </Card>
  );
}

function PrivacyNote({ inline = false }: { inline?: boolean }) {
  const text = (
    <>
      Your holdings are saved only in this browser on this device (localStorage). They aren&apos;t
      synced, backed up or linked to a wallet, and clearing site data deletes them. To price them,
      only the tokens&apos; mint addresses are sent to CryptoScope&apos;s server, which asks CoinGecko
      for current prices; quantities and purchase prices never leave your browser.
    </>
  );
  return inline ? (
    <p data-testid="privacy-note">{text}</p>
  ) : (
    <p data-testid="privacy-note" className="mt-4 text-xs leading-relaxed text-zinc-500">{text}</p>
  );
}

export function PortfolioSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy aria-label="Loading portfolio">
      <Card className="grid grid-cols-2 gap-5 p-4 sm:p-5 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-2">
            <div className={`h-3 w-20 ${skeletonClass}`} />
            <div className={`h-7 w-28 ${skeletonClass}`} />
          </div>
        ))}
      </Card>
      <Card className="divide-y divide-line-soft">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-4 sm:px-5">
            <div className={`h-9 w-9 rounded-full ${skeletonClass}`} />
            <div className="flex-1 space-y-2">
              <div className={`h-3.5 w-24 ${skeletonClass}`} />
              <div className={`h-3 w-40 ${skeletonClass}`} />
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
