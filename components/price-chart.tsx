"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { CoinGeckoErrorCode } from "@/lib/coingecko";
import { formatPrice, formatTimeUtc } from "@/lib/format";
import {
  chartBounds,
  formatAxisTime,
  formatChartTime,
  linePath,
  nearestPointIndex,
  PRICE_RANGES,
  priceExtent,
  type PriceHistory,
  type PriceRange,
} from "@/lib/price-history";
import { buttonClass, skeletonClass } from "./ui";

/** What the server (first range) or /api/price-history returned. */
export type HistoryResult =
  | { ok: true; data: PriceHistory }
  | { ok: false; code: CoinGeckoErrorCode | "network" | "not_listed" | "invalid_request" };

type Slot = { status: "loading" } | { status: "done"; result: HistoryResult };

const ERROR_TEXT: Partial<Record<string, string>> = {
  rate_limited: "CoinGecko's free API limit was reached for the moment. Please wait about a minute and try again.",
  network: "Price history couldn't be reached. Check your connection and try again.",
  missing_key: "CryptoScope isn't connected to CoinGecko on the server right now.",
  unauthorized: "CoinGecko didn't accept this site's API key.",
};

// Drawing box (SVG user units). The SVG stretches to the container; the line
// keeps a constant width via vector-effect, and labels are HTML so text never
// stretches.
const W = 1000;
const H = 300;

/**
 * Interactive USD price chart. The first range arrives rendered from the
 * server; other ranges are fetched once from /api/price-history and kept for
 * the rest of the visit, so switching back costs no request.
 */
export function PriceChart({
  address,
  symbol,
  initial,
}: {
  address: string;
  symbol: string;
  initial: { range: PriceRange; result: HistoryResult };
}) {
  const [range, setRange] = useState<PriceRange>(initial.range);
  const [slots, setSlots] = useState<Partial<Record<PriceRange, Slot>>>({
    [initial.range]: { status: "done", result: initial.result },
  });
  const inflight = useRef(new Map<PriceRange, AbortController>());

  useEffect(() => {
    const controllers = inflight.current;
    return () => controllers.forEach((c) => c.abort());
  }, []);

  function load(r: PriceRange) {
    if (inflight.current.has(r)) return;
    const controller = new AbortController();
    inflight.current.set(r, controller);
    setSlots((s) => ({ ...s, [r]: { status: "loading" } }));
    fetch(`/api/price-history?address=${encodeURIComponent(address)}&range=${r}`, {
      signal: controller.signal,
    })
      .then(async (res) => (await res.json()) as HistoryResult)
      .catch((): HistoryResult | null => (controller.signal.aborted ? null : { ok: false, code: "network" }))
      .then((result) => {
        inflight.current.delete(r);
        if (result) setSlots((s) => ({ ...s, [r]: { status: "done", result } }));
      });
  }

  function select(r: PriceRange) {
    setRange(r);
    // Successful ranges are kept; failed ones are retried when picked again.
    const slot = slots[r];
    if (!slot || (slot.status === "done" && !slot.result.ok)) load(r);
  }

  const slot = slots[range];
  const result = slot?.status === "done" ? slot.result : null;
  const points = result?.ok ? result.data.points : [];

  return (
    <div data-testid="price-chart" data-range={range}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Chart range"
          className="inline-flex rounded-lg border border-line bg-canvas p-1"
        >
          {PRICE_RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={range === r.id}
              data-range={r.id}
              onClick={() => select(r.id)}
              className={`h-9 min-w-12 rounded-md px-3 text-sm font-medium tabular-nums outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/50 ${
                range === r.id ? "bg-accent/[0.16] text-white" : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        {result?.ok ? (
          <p className="text-xs text-zinc-500">Fetched {formatTimeUtc(result.data.fetchedAt)}</p>
        ) : null}
      </div>

      {!result ? (
        <ChartSkeleton />
      ) : !result.ok ? (
        <ChartError code={result.code} onRetry={() => load(range)} />
      ) : points.length < 2 ? (
        <ChartEmpty />
      ) : (
        <ChartBody key={range} range={range} points={points} symbol={symbol} />
      )}
    </div>
  );
}

function ChartBody({
  range,
  points,
  symbol,
}: {
  range: PriceRange;
  points: PriceHistory["points"];
  symbol: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const plotRef = useRef<HTMLDivElement>(null);

  const first = points[0];
  const last = points[points.length - 1];
  const t0 = first[0];
  const span = last[0] - t0 || 1;
  const { lo, hi } = chartBounds(points);
  const { min, max } = priceExtent(points);
  const withYear = range !== "24h";
  const xPct = (t: number) => ((t - t0) / span) * 100;
  const yPct = (v: number) => 100 - ((v - lo) / (hi - lo)) * 100;
  const path = linePath(points, W, H);

  function pick(e: PointerEvent<HTMLDivElement>) {
    const box = plotRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const frac = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    setActive(nearestPointIndex(points, t0 + frac * span));
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.shiftKey ? 10 : 1;
    const current = active ?? points.length - 1;
    const next =
      e.key === "ArrowLeft" ? current - step
      : e.key === "ArrowRight" ? current + step
      : e.key === "Home" ? 0
      : e.key === "End" ? points.length - 1
      : e.key === "Escape" ? null
      : undefined;
    if (next === undefined) return;
    e.preventDefault();
    setActive(next === null ? null : Math.min(points.length - 1, Math.max(0, next)));
  }

  const point = active !== null ? points[active] : null;

  return (
    <div className="mt-4">
      <dl className="grid grid-cols-2 gap-4">
        <div className="min-w-0">
          <dt className="text-xs text-zinc-500">First in range</dt>
          <dd data-testid="chart-first" className="mt-1 text-base font-semibold tabular-nums text-zinc-100 sm:text-lg">
            {formatPrice(first[1])}
          </dd>
          <dd className="mt-0.5 text-xs text-zinc-500">{formatChartTime(first[0], withYear)}</dd>
        </div>
        <div className="min-w-0 text-right">
          <dt className="text-xs text-zinc-500">Latest</dt>
          <dd data-testid="chart-latest" className="mt-1 text-base font-semibold tabular-nums text-zinc-100 sm:text-lg">
            {formatPrice(last[1])}
          </dd>
          <dd className="mt-0.5 text-xs text-zinc-500">{formatChartTime(last[0], withYear)}</dd>
        </div>
      </dl>

      <div className="relative mt-4">
        <div
          ref={plotRef}
          role="img"
          tabIndex={0}
          aria-label={`${symbol} USD price, ${PRICE_RANGES.find((r) => r.id === range)!.label}: from ${formatPrice(first[1])} to ${formatPrice(last[1])}. Use the arrow keys to read individual points.`}
          data-testid="chart-plot"
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setActive(null);
          }}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
          className="relative h-56 cursor-crosshair touch-pan-y rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/40 sm:h-72"
        >
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full overflow-visible"
            aria-hidden
          >
            <defs>
              <linearGradient id="price-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.14" />
                <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0.25, 0.5, 0.75].map((f) => (
              <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="var(--color-line-soft)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
            ))}
            <path d={`${path}L${W} ${H}L0 ${H}Z`} fill="url(#price-fill)" />
            <path
              d={path}
              fill="none"
              stroke="var(--color-accent-soft)"
              strokeWidth="1.75"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* High / low of the range (actual data points). */}
          <span data-testid="chart-high" className="pointer-events-none absolute -top-1 left-0 z-10 rounded bg-surface/85 px-1 text-[11px] tabular-nums text-zinc-500">
            High {formatPrice(max)}
          </span>
          <span data-testid="chart-low" className="pointer-events-none absolute -bottom-1 left-0 z-10 rounded bg-surface/85 px-1 text-[11px] tabular-nums text-zinc-500">
            Low {formatPrice(min)}
          </span>

          {point ? (
            <>
              <div
                className="pointer-events-none absolute inset-y-0 w-px bg-zinc-500/60"
                style={{ left: `${xPct(point[0])}%` }}
              />
              <div
                className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-canvas bg-accent-soft"
                style={{ left: `${xPct(point[0])}%`, top: `${yPct(point[1])}%` }}
              />
              <div
                role="status"
                data-testid="chart-tooltip"
                className="pointer-events-none absolute top-6 z-20 w-max max-w-[220px] rounded-lg border border-line bg-raised px-3 py-2 shadow-lg shadow-black/40"
                style={
                  xPct(point[0]) > 50
                    ? { right: `calc(${100 - xPct(point[0])}% + 10px)` }
                    : { left: `calc(${xPct(point[0])}% + 10px)` }
                }
              >
                <p className="text-sm font-semibold tabular-nums text-white">{formatPrice(point[1])}</p>
                <p className="mt-0.5 text-xs text-zinc-400">{formatChartTime(point[0], withYear)}</p>
              </div>
            </>
          ) : null}
        </div>

        <div className="mt-2 flex justify-between text-[11px] tabular-nums text-zinc-500" aria-hidden>
          <span>{formatAxisTime(first[0], range)}</span>
          <span>{formatAxisTime(t0 + span / 2, range)}</span>
          <span>{formatAxisTime(last[0], range)}</span>
        </div>
      </div>
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div aria-busy aria-label="Loading price history" data-testid="chart-loading" className="mt-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className={`h-3 w-20 ${skeletonClass}`} />
          <div className={`h-5 w-24 ${skeletonClass}`} />
        </div>
        <div className="flex flex-col items-end space-y-2">
          <div className={`h-3 w-14 ${skeletonClass}`} />
          <div className={`h-5 w-24 ${skeletonClass}`} />
        </div>
      </div>
      <div className={`mt-4 h-56 w-full rounded-lg sm:h-72 ${skeletonClass}`} />
    </div>
  );
}

function ChartEmpty() {
  return (
    <div data-testid="chart-empty" className="mt-4 flex h-56 flex-col items-center justify-center rounded-lg border border-dashed border-line px-6 text-center sm:h-72">
      <p className="text-sm font-medium text-zinc-200">No price history for this range</p>
      <p className="mt-1 max-w-sm text-sm text-zinc-500">
        CoinGecko returned too few prices to draw a chart. Try another range.
      </p>
    </div>
  );
}

function ChartError({ code, onRetry }: { code: string; onRetry: () => void }) {
  return (
    <div role="alert" data-testid="chart-error" data-error-code={code} className="mt-4 flex h-56 flex-col items-center justify-center rounded-lg border border-down/25 bg-down/[0.04] px-6 text-center sm:h-72">
      <p className="text-sm font-medium text-zinc-100">Couldn&apos;t load price history</p>
      <p className="mt-1 max-w-sm text-sm text-zinc-400">
        {ERROR_TEXT[code] ?? "CoinGecko couldn't provide price history right now. Please try again in a moment."}
      </p>
      <button type="button" onClick={onRetry} className={`${buttonClass.secondary} mt-4`}>
        Try again
      </button>
    </div>
  );
}
