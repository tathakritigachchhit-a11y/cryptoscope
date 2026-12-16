import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import {
  chartBounds,
  formatAxisTime,
  formatChartTime,
  isCoinGeckoId,
  isPriceRange,
  linePath,
  nearestPointIndex,
  parseMarketChart,
  PRICE_RANGES,
  priceExtent,
  rangeDays,
  type MarketChartResponse,
  type PricePoint,
} from "@/lib/price-history";

// Recorded CoinGecko response (see tests/fixtures/README.md).
const raw = JSON.parse(
  readFileSync(new URL("./fixtures/market-chart-bonk-24h.json", import.meta.url), "utf8"),
) as { prices: [number, number][] };

describe("ranges and identifiers", () => {
  test("24H, 7D, 30D and 90D map to CoinGecko days", () => {
    assert.deepEqual(PRICE_RANGES.map((r) => [r.id, r.label, rangeDays(r.id)]), [
      ["24h", "24H", 1],
      ["7d", "7D", 7],
      ["30d", "30D", 30],
      ["90d", "90D", 90],
    ]);
    assert.equal(isPriceRange("7d"), true);
    for (const bad of ["1y", "max", "", null, "7D", "24h "]) assert.equal(isPriceRange(bad), false);
  });

  test("coin ids are validated before any request", () => {
    for (const ok of ["bonk", "usd-coin", "jupiter-exchange-solana"]) assert.equal(isCoinGeckoId(ok), true);
    for (const bad of ["", "Bonk", "../simple/price", "bonk?x=1", "a b", null, "x".repeat(101)]) {
      assert.equal(isCoinGeckoId(bad), false, String(bad));
    }
  });
});

describe("parseMarketChart", () => {
  test("recorded BONK 24H response: every point kept, in order, unchanged", () => {
    const points = parseMarketChart(raw)!;
    assert.equal(points.length, 288);
    assert.deepEqual(points[0], raw.prices[0]);
    assert.deepEqual(points.at(-1), raw.prices.at(-1));
    assert.ok(points.every((p, i) => i === 0 || p[0] > points[i - 1][0]));
  });

  test("malformed points are dropped, never repaired or invented", () => {
    const messy = {
      prices: [
        [3000, 3],
        [1000, 1],
        [2000, null],
        [2500, Number.NaN],
        [-5, 2],
        ["4000", 4],
        [5000, -1],
        [6000],
        "x",
        [1000, 1.5], // duplicate time: last one wins, no extra point
      ],
    } as unknown as MarketChartResponse;
    assert.deepEqual(parseMarketChart(messy), [
      [1000, 1.5],
      [3000, 3],
    ]);
  });

  test("empty history is an empty list; a missing or broken body is null", () => {
    assert.deepEqual(parseMarketChart({ prices: [] }), []);
    assert.equal(parseMarketChart({}), null);
    assert.equal(parseMarketChart({ prices: "nope" }), null);
    assert.equal(parseMarketChart({ error: "coin not found" } as MarketChartResponse), null);
  });
});

describe("chart geometry", () => {
  const pts: PricePoint[] = [
    [0, 10],
    [100, 30],
    [200, 20],
    [400, 40],
  ];

  test("nearest point by time", () => {
    assert.equal(nearestPointIndex(pts, -50), 0);
    assert.equal(nearestPointIndex(pts, 49), 0);
    assert.equal(nearestPointIndex(pts, 51), 1);
    assert.equal(nearestPointIndex(pts, 299), 2);
    assert.equal(nearestPointIndex(pts, 301), 3);
    assert.equal(nearestPointIndex(pts, 9999), 3);
    assert.equal(nearestPointIndex([[5, 1]], 0), 0);
  });

  test("high and low are actual data values", () => {
    assert.deepEqual(priceExtent(pts), { min: 10, max: 40 });
  });

  test("scale has headroom; flat series is centred, never below zero", () => {
    const b = chartBounds(pts);
    assert.ok(b.lo < 10 && b.hi > 40);
    const flat = chartBounds([[0, 1], [1, 1]]);
    assert.ok(flat.lo < 1 && flat.hi > 1 && flat.lo >= 0);
    assert.ok(Math.abs(1 - (flat.lo + flat.hi) / 2) < 1e-9);
    assert.equal(chartBounds([[0, 0.000001], [1, 0.000002]]).lo >= 0, true);
  });

  test("path spans the box, one segment per real point", () => {
    const d = linePath(pts, 1000, 300);
    assert.ok(d.startsWith("M0.00 "));
    assert.equal((d.match(/[ML]/g) ?? []).length, pts.length);
    assert.ok(d.includes("L1000.00 "));
    assert.equal(linePath([], 1000, 300), "");
  });
});

describe("time formatting (UTC)", () => {
  const t = Date.UTC(2026, 11, 16, 4, 5);
  test("tooltip", () => {
    assert.equal(formatChartTime(t, false), "16 Dec, 04:05 UTC");
    assert.equal(formatChartTime(t, true), "16 Dec 2026, 04:05 UTC");
  });
  test("axis", () => {
    assert.equal(formatAxisTime(t, "24h"), "04:05 UTC");
    assert.equal(formatAxisTime(t, "90d"), "16 Dec");
  });
});
