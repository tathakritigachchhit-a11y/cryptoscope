import type { Holding } from "./portfolio";

/**
 * Portfolio maths. Pure, so every figure can be tested.
 *
 *   current value  = quantity x current price
 *   invested       = quantity x average purchase price
 *   unrealized P/L = current value - invested
 *   P/L %          = unrealized P/L / invested x 100
 *
 * A holding without a current price has no value or P/L (shown as "—"), and
 * is left out of the value and P/L totals: its cost is never compared with
 * a value we don't have. P/L % is undefined (null) when nothing was invested
 * (purchase price 0, or quantity 0). Nothing is estimated.
 */

export type HoldingRow = {
  holding: Holding;
  /** CoinGecko's current USD price, or null if unavailable. */
  priceUsd: number | null;
  investedUsd: number;
  valueUsd: number | null;
  plUsd: number | null;
  plPct: number | null;
  /** Share of the total current value (0..1), or null if not priced / total is 0. */
  share: number | null;
};

export type PortfolioTotals = {
  /** Sum of current values of priced holdings; null if no holding is priced. */
  valueUsd: number | null;
  /** Sum of invested amounts of all holdings (user data, always known). */
  investedUsd: number;
  /** Invested amount of priced holdings only: the base for total P/L. */
  pricedInvestedUsd: number;
  plUsd: number | null;
  plPct: number | null;
  pricedCount: number;
  holdingCount: number;
};

export function plPercent(plUsd: number, investedUsd: number): number | null {
  return investedUsd > 0 ? (plUsd / investedUsd) * 100 : null;
}

export function computePortfolio(
  holdings: Holding[],
  prices: ReadonlyMap<string, number | null>,
): { rows: HoldingRow[]; totals: PortfolioTotals } {
  const rows: HoldingRow[] = holdings.map((holding) => {
    const raw = prices.get(holding.address);
    const priceUsd = typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? raw : null;
    const investedUsd = holding.quantity * holding.avgPriceUsd;
    const valueUsd = priceUsd === null ? null : holding.quantity * priceUsd;
    const plUsd = valueUsd === null ? null : valueUsd - investedUsd;
    return {
      holding,
      priceUsd,
      investedUsd,
      valueUsd,
      plUsd,
      plPct: plUsd === null ? null : plPercent(plUsd, investedUsd),
      share: null,
    };
  });

  const priced = rows.filter((r) => r.valueUsd !== null);
  const valueUsd = priced.length ? priced.reduce((s, r) => s + r.valueUsd!, 0) : null;
  const pricedInvestedUsd = priced.reduce((s, r) => s + r.investedUsd, 0);
  const plUsd = valueUsd === null ? null : valueUsd - pricedInvestedUsd;

  if (valueUsd !== null && valueUsd > 0) {
    for (const r of priced) r.share = r.valueUsd! / valueUsd;
  }

  return {
    rows,
    totals: {
      valueUsd,
      investedUsd: rows.reduce((s, r) => s + r.investedUsd, 0),
      pricedInvestedUsd,
      plUsd,
      plPct: plUsd === null ? null : plPercent(plUsd, pricedInvestedUsd),
      pricedCount: priced.length,
      holdingCount: rows.length,
    },
  };
}

/** Categorical slots for the allocation bar (validated on the dark card surface). */
export const ALLOCATION_COLORS = ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#9887ef"] as const;
export const ALLOCATION_OTHER_COLOR = "#52525b";

export type AllocationSlice = {
  key: string;
  label: string;
  name: string;
  valueUsd: number;
  share: number;
  color: string;
  /** Holdings folded into "Other". */
  count: number;
};

/**
 * Allocation by current value: the largest holdings get their own colour (at
 * most six, in a fixed order); the rest are folded into "Other". Colours are
 * assigned in portfolio order among the shown holdings, so a holding keeps its
 * colour while prices move. Holdings worth 0 or without a price are left out.
 */
export function allocationSlices(rows: HoldingRow[]): AllocationSlice[] {
  const valued = rows.filter((r) => r.share !== null && r.valueUsd! > 0);
  const byValue = [...valued].sort((a, b) => b.valueUsd! - a.valueUsd!);
  const own = byValue.length > ALLOCATION_COLORS.length ? byValue.slice(0, ALLOCATION_COLORS.length - 1) : byValue;
  const ownSet = new Set(own);
  const rest = byValue.filter((r) => !ownSet.has(r));

  // Colour by portfolio order, so colours don't swap when ranks change.
  const colorOf = new Map(valued.filter((r) => ownSet.has(r)).map((r, i) => [r, ALLOCATION_COLORS[i]]));

  const slices: AllocationSlice[] = own.map((r) => ({
    key: r.holding.address,
    label: r.holding.symbol,
    name: r.holding.name,
    valueUsd: r.valueUsd!,
    share: r.share!,
    color: colorOf.get(r)!,
    count: 1,
  }));
  if (rest.length) {
    slices.push({
      key: "other",
      label: "Other",
      name: `${rest.length} smaller holding${rest.length === 1 ? "" : "s"}`,
      valueUsd: rest.reduce((s, r) => s + r.valueUsd!, 0),
      share: rest.reduce((s, r) => s + r.share!, 0),
      color: ALLOCATION_OTHER_COLOR,
      count: rest.length,
    });
  }
  return slices;
}
