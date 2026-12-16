/**
 * Historical USD prices for the token page chart. Pure helpers (no fetching),
 * shared by the server and the chart in the browser.
 *
 * Data comes from CoinGecko's `/coins/{id}/market_chart`, which only exists
 * for coins listed on CoinGecko: unlisted Solana tokens have no history (the
 * contract-address variant of the endpoint returns 404 "coin not found" for
 * them too). Points are never generated, interpolated or filled in.
 */

export const PRICE_RANGES = [
  { id: "24h", label: "24H", days: 1 },
  { id: "7d", label: "7D", days: 7 },
  { id: "30d", label: "30D", days: 30 },
  { id: "90d", label: "90D", days: 90 },
] as const;

export type PriceRange = (typeof PRICE_RANGES)[number]["id"];

export const DEFAULT_PRICE_RANGE: PriceRange = "24h";

export function isPriceRange(value: unknown): value is PriceRange {
  return PRICE_RANGES.some((r) => r.id === value);
}

export function rangeDays(range: PriceRange): number {
  return PRICE_RANGES.find((r) => r.id === range)!.days;
}

/** CoinGecko coin ids are lowercase slugs, e.g. "bonk", "usd-coin". */
export function isCoinGeckoId(value: unknown): value is string {
  return typeof value === "string" && /^[a-z0-9-]{1,100}$/.test(value);
}

/** [unix ms, USD price] */
export type PricePoint = [number, number];

export type PriceHistory = {
  range: PriceRange;
  /** Sorted by time; only valid points CoinGecko returned. */
  points: PricePoint[];
  fetchedAt: number;
};

/** GET /coins/{id}/market_chart?vs_currency=usd&days=N */
export type MarketChartResponse = {
  prices?: unknown;
};

/**
 * Keeps only well-formed points ([finite time > 0, finite price >= 0]),
 * sorted by time, one per timestamp. Malformed points are dropped, never
 * repaired. Returns null if `prices` isn't an array at all.
 */
export function parseMarketChart(raw: MarketChartResponse): PricePoint[] | null {
  if (!Array.isArray(raw?.prices)) return null;
  const byTime = new Map<number, number>();
  for (const p of raw.prices) {
    if (!Array.isArray(p) || p.length < 2) continue;
    const [t, v] = p;
    if (typeof t !== "number" || typeof v !== "number") continue;
    if (!Number.isFinite(t) || t <= 0 || !Number.isFinite(v) || v < 0) continue;
    byTime.set(t, v);
  }
  return [...byTime.entries()].sort((a, b) => a[0] - b[0]);
}

/** Index of the point closest in time to `t` (points sorted, non-empty). */
export function nearestPointIndex(points: PricePoint[], t: number): number {
  let lo = 0;
  let hi = points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid][0] < t) lo = mid + 1;
    else hi = mid;
  }
  if (lo > 0 && Math.abs(points[lo - 1][0] - t) <= Math.abs(points[lo][0] - t)) return lo - 1;
  return lo;
}

/** Lowest and highest price in the series (points non-empty). */
export function priceExtent(points: PricePoint[]): { min: number; max: number } {
  let min = Infinity;
  let max = -Infinity;
  for (const [, v] of points) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  return { min, max };
}

/**
 * Vertical scale bounds with a little headroom. A flat series (e.g. a
 * stablecoin over 24h) is centred instead of collapsing to a line at the edge.
 * Only affects drawing, never the values shown.
 */
export function chartBounds(points: PricePoint[]): { lo: number; hi: number } {
  const { min, max } = priceExtent(points);
  const span = max - min;
  const pad = span > 0 ? span * 0.08 : Math.max(Math.abs(max) * 0.01, 1e-12);
  return { lo: Math.max(0, min - pad), hi: max + pad };
}

/** SVG path for the series in a `width` x `height` box. */
export function linePath(points: PricePoint[], width: number, height: number): string {
  if (points.length === 0) return "";
  const t0 = points[0][0];
  const span = points[points.length - 1][0] - t0 || 1;
  const { lo, hi } = chartBounds(points);
  const x = (t: number) => ((t - t0) / span) * width;
  const y = (v: number) => height - ((v - lo) / (hi - lo)) * height;
  return points
    .map(([t, v], i) => `${i ? "L" : "M"}${x(t).toFixed(2)} ${y(v).toFixed(2)}`)
    .join("");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "16 Dec, 04:50 UTC" (24H) or "16 Dec 2026, 04:00 UTC". Always UTC, like the rest of the site. */
export function formatChartTime(ms: number, withYear: boolean): string {
  const d = new Date(ms);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  const date = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}${withYear ? ` ${d.getUTCFullYear()}` : ""}`;
  return `${date}, ${hh}:${mm} UTC`;
}

/** "16 Dec" or "04:50" for the axis under the chart. */
export function formatAxisTime(ms: number, range: PriceRange): string {
  const d = new Date(ms);
  if (range === "24h") {
    return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`;
  }
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
