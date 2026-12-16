import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { formatQuantity, formatSignedUsd, formatUsd } from "@/lib/format";
import {
  editHolding,
  parseAmount,
  parsePortfolio,
  PORTFOLIO_MAX,
  removeHolding,
  saveHolding,
  serializePortfolio,
  validateHoldingInput,
  type Holding,
} from "@/lib/portfolio";
import { allocationSlices, ALLOCATION_OTHER_COLOR, computePortfolio, plPercent } from "@/lib/portfolio-calc";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const JUP = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const SOL = "So11111111111111111111111111111111111111112";
const FAKE = "BonkUg9t46HnxF4erZzmnB4Ae6oEcDS4V66zqUoUhwWY";

const h = (address: string, quantity: number, avgPriceUsd: number, symbol = "T"): Holding => ({
  address, symbol, name: symbol, quantity, avgPriceUsd, addedAt: 1, updatedAt: 1,
});
const close = (a: number | null, b: number, eps = 1e-9) => assert.ok(a !== null && Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${a} ≈ ${b}`);

describe("parseAmount", () => {
  test("accepts plain decimals and comma-grouped thousands", () => {
    assert.equal(parseAmount("1500"), 1500);
    assert.equal(parseAmount(" 0.00002 "), 0.00002);
    assert.equal(parseAmount(".5"), 0.5);
    assert.equal(parseAmount("2."), 2);
    assert.equal(parseAmount("1,500,000.25"), 1500000.25);
    assert.equal(parseAmount("0"), 0);
  });
  test("rejects anything ambiguous or invalid instead of guessing", () => {
    for (const bad of ["", "-1", "1e5", "1,5", "12,34", "abc", "1.2.3", "$5", "Infinity", "NaN", "1".repeat(40), "9".repeat(17)]) {
      assert.equal(parseAmount(bad), null, bad);
    }
  });
});

describe("validateHoldingInput", () => {
  test("quantity must be > 0; purchase price may be 0 (airdrop)", () => {
    assert.deepEqual(validateHoldingInput({ quantity: "10", avgPriceUsd: "0" }), { ok: true, quantity: 10, avgPriceUsd: 0 });
    const zero = validateHoldingInput({ quantity: "0", avgPriceUsd: "1" });
    assert.equal(zero.ok, false);
    assert.match(!zero.ok ? zero.errors.quantity! : "", /more than 0/);
    const empty = validateHoldingInput({ quantity: "", avgPriceUsd: "" });
    assert.ok(!empty.ok && empty.errors.quantity && empty.errors.avgPriceUsd);
    const bad = validateHoldingInput({ quantity: "1,5", avgPriceUsd: "-2" });
    assert.ok(!bad.ok && bad.errors.quantity && bad.errors.avgPriceUsd);
  });
});

describe("storage", () => {
  test("round-trips; invalid entries are dropped, never repaired", () => {
    const good = [h(BONK, 1_000_000, 0.000002, "BONK"), h(JUP, 25.5, 0.8, "JUP")];
    assert.deepEqual(parsePortfolio(serializePortfolio(good)), good);
    const raw = JSON.stringify([
      ...good,
      { ...good[0] }, // duplicate
      { ...h(SOL, -1, 1) }, // negative quantity
      { ...h(SOL, 1, Number.NaN) },
      { address: "nope", quantity: 1, avgPriceUsd: 1 },
      { address: SOL, quantity: "5", avgPriceUsd: 1 },
      null,
      "x",
    ]);
    assert.deepEqual(parsePortfolio(raw).map((x) => x.address), [BONK, JUP]);
    for (const junk of [null, "", "{", "{}", "42"]) assert.deepEqual(parsePortfolio(junk), []);
  });
  test("labels are cleaned; a missing timestamp becomes 0", () => {
    const [x] = parsePortfolio(JSON.stringify([{ address: SOL, symbol: " SOL\u0000 ", name: "", quantity: 1, avgPriceUsd: 2 }]));
    assert.equal(x.symbol, "SOL");
    assert.equal(x.name, "SOL");
    assert.equal(x.addedAt, 0);
  });
});

describe("save, edit, remove", () => {
  test("add puts the newest first; saving an existing token updates it (no duplicate)", () => {
    let r = saveHolding([], { address: BONK, symbol: "BONK", name: "Bonk" }, { quantity: 5, avgPriceUsd: 1 }, 10);
    assert.ok(r.ok);
    r = saveHolding(r.holdings, { address: JUP, symbol: "JUP", name: "Jupiter" }, { quantity: 2, avgPriceUsd: 3 }, 20);
    assert.ok(r.ok);
    assert.deepEqual(r.holdings.map((x) => x.address), [JUP, BONK]);
    r = saveHolding(r.holdings, { address: BONK, symbol: "BONK", name: "Bonk" }, { quantity: 7, avgPriceUsd: 2 }, 30);
    assert.ok(r.ok);
    assert.equal(r.holdings.length, 2);
    const bonk = r.holdings.find((x) => x.address === BONK)!;
    assert.deepEqual([bonk.quantity, bonk.avgPriceUsd, bonk.addedAt, bonk.updatedAt], [7, 2, 10, 30]);
  });
  test("a look-alike with the same symbol is a separate holding", () => {
    const r = saveHolding([h(BONK, 1, 1, "Bonk")], { address: FAKE, symbol: "Bonk", name: "Bonk" }, { quantity: 1, avgPriceUsd: 1 });
    assert.ok(r.ok && r.holdings.length === 2);
  });
  test("edit and remove", () => {
    const start = [h(BONK, 1, 1), h(JUP, 2, 2)];
    const e = editHolding(start, JUP, { quantity: 9, avgPriceUsd: 0.5 }, 5);
    assert.ok(e.ok && e.holdings[1].quantity === 9 && e.holdings[1].avgPriceUsd === 0.5);
    assert.deepEqual(editHolding(start, SOL, { quantity: 1, avgPriceUsd: 1 }), { ok: false, reason: "not_found" });
    assert.deepEqual(removeHolding(start, BONK).map((x) => x.address), [JUP]);
  });
  test(`invalid input and the ${PORTFOLIO_MAX}-holding limit`, () => {
    assert.deepEqual(saveHolding([], { address: "x", symbol: "X", name: "X" }, { quantity: 1, avgPriceUsd: 1 }), { ok: false, reason: "invalid" });
    assert.deepEqual(saveHolding([], { address: BONK, symbol: "B", name: "B" }, { quantity: -1, avgPriceUsd: 1 }), { ok: false, reason: "invalid" });
    const full = Array.from({ length: PORTFOLIO_MAX }, (_, i) => h(`${"1".repeat(31)}${"23456789ABCDEFGHJKLMNPQRSTUVWXYZab"[i]}`, 1, 1));
    assert.deepEqual(saveHolding(full, { address: BONK, symbol: "B", name: "B" }, { quantity: 1, avgPriceUsd: 1 }), { ok: false, reason: "full" });
    assert.ok(saveHolding(full, full[3], { quantity: 2, avgPriceUsd: 1 }).ok, "editing still works when full");
  });
});

describe("calculations", () => {
  const holdings = [h(BONK, 1_000_000, 0.000002, "BONK"), h(JUP, 100, 0.5, "JUP"), h(SOL, 2, 150, "SOL")];
  const prices = new Map<string, number | null>([[BONK, 0.0000018], [JUP, 0.6], [SOL, 120]]);
  const { rows, totals } = computePortfolio(holdings, prices);

  test("per holding: value, invested, P/L, P/L %", () => {
    const [bonk, jup, sol] = rows;
    close(bonk.valueUsd, 1.8); close(bonk.investedUsd, 2); close(bonk.plUsd, -0.2); close(bonk.plPct, -10);
    close(jup.valueUsd, 60); close(jup.investedUsd, 50); close(jup.plUsd, 10); close(jup.plPct, 20);
    close(sol.valueUsd, 240); close(sol.investedUsd, 300); close(sol.plUsd, -60); close(sol.plPct, -20);
  });

  test("totals", () => {
    close(totals.valueUsd, 301.8);
    close(totals.investedUsd, 352);
    close(totals.plUsd, -50.2);
    close(totals.plPct, (-50.2 / 352) * 100);
    assert.equal(totals.pricedCount, 3);
  });

  test("shares add up to 100%", () => {
    close(rows.reduce((s, r) => s + r.share!, 0), 1);
    close(rows[2].share, 240 / 301.8);
  });

  test("missing price: no value or P/L, excluded from value and P/L totals but not from invested", () => {
    const p = new Map(prices); p.set(JUP, null);
    const { rows: r, totals: t } = computePortfolio(holdings, p);
    assert.deepEqual([r[1].valueUsd, r[1].plUsd, r[1].plPct, r[1].share], [null, null, null, null]);
    close(r[1].investedUsd, 50);
    close(t.valueUsd, 241.8);
    close(t.investedUsd, 352);
    close(t.pricedInvestedUsd, 302);
    close(t.plUsd, 241.8 - 302);
    close(t.plPct, ((241.8 - 302) / 302) * 100);
    assert.equal(t.pricedCount, 2);
    // A token CoinGecko didn't return at all (not in the map) behaves the same.
    assert.equal(computePortfolio([h(FAKE, 1, 1)], new Map()).rows[0].valueUsd, null);
  });

  test("no prices at all: totals are unavailable, not zero", () => {
    const { totals: t } = computePortfolio(holdings, new Map());
    assert.deepEqual([t.valueUsd, t.plUsd, t.plPct, t.pricedCount], [null, null, null, 0]);
    close(t.investedUsd, 352);
  });

  test("zero purchase price (airdrop): P/L in USD, P/L % undefined", () => {
    const { rows: r, totals: t } = computePortfolio([h(JUP, 10, 0)], new Map([[JUP, 0.6]]));
    close(r[0].plUsd, 6);
    assert.equal(r[0].plPct, null);
    assert.equal(t.plPct, null);
  });

  test("zero quantity (hand-edited storage): everything 0, no division by zero", () => {
    const { rows: r, totals: t } = computePortfolio([h(JUP, 0, 1)], new Map([[JUP, 0.6]]));
    assert.deepEqual([r[0].valueUsd, r[0].investedUsd, r[0].plUsd, r[0].plPct, r[0].share], [0, 0, 0, null, null]);
    assert.deepEqual([t.valueUsd, t.plPct], [0, null]);
    assert.deepEqual(allocationSlices(r), []);
  });

  test("a bad price value from the API is treated as missing", () => {
    const { rows: r } = computePortfolio([h(JUP, 1, 1)], new Map([[JUP, Number.NaN]]));
    assert.equal(r[0].priceUsd, null);
  });

  test("plPercent", () => {
    assert.equal(plPercent(10, 50), 20);
    assert.equal(plPercent(10, 0), null);
  });
});

describe("allocation", () => {
  test("one colour per holding (portfolio order), shares sum to 1", () => {
    const hs = [h(BONK, 1, 1, "A"), h(JUP, 1, 1, "B"), h(SOL, 1, 1, "C")];
    const { rows } = computePortfolio(hs, new Map([[BONK, 10], [JUP, 30], [SOL, 60]]));
    const s = allocationSlices(rows);
    assert.deepEqual(s.map((x) => x.label), ["C", "B", "A"]); // largest first
    assert.deepEqual(s.map((x) => x.color), ["#00a888", "#e76624", "#338ced"]); // colour by portfolio order
    close(s.reduce((a, x) => a + x.share, 0), 1);
  });

  test("more than six holdings: top five plus Other", () => {
    const addrs = Array.from({ length: 8 }, (_, i) => `${"1".repeat(31)}${"23456789"[i]}`);
    const hs = addrs.map((a, i) => h(a, 1, 1, `T${i}`));
    const { rows } = computePortfolio(hs, new Map(addrs.map((a, i) => [a, i + 1])));
    const s = allocationSlices(rows);
    assert.equal(s.length, 6);
    assert.deepEqual(s.slice(0, 5).map((x) => x.label), ["T7", "T6", "T5", "T4", "T3"]);
    assert.deepEqual([s[5].label, s[5].count, s[5].valueUsd, s[5].color], ["Other", 3, 6, ALLOCATION_OTHER_COLOR]);
    close(s.reduce((a, x) => a + x.share, 0), 1);
  });

  test("unpriced holdings are left out", () => {
    const { rows } = computePortfolio([h(BONK, 1, 1, "A"), h(JUP, 1, 1, "B")], new Map([[BONK, 5]]));
    assert.deepEqual(allocationSlices(rows).map((x) => [x.label, x.share]), [["A", 1]]);
  });
});

describe("formatting", () => {
  test("USD amounts never round small values to zero", () => {
    assert.equal(formatUsd(1234.567), "$1,234.57");
    assert.equal(formatUsd(0.45213), "$0.4521");
    assert.equal(formatUsd(0.0000183), "$0.0₄1830");
    assert.equal(formatUsd(-0.2), "-$0.2");
    assert.equal(formatUsd(0), "$0.00");
    assert.equal(formatUsd(null), "—");
  });
  test("signed P/L", () => {
    assert.equal(formatSignedUsd(10), "+$10.00");
    assert.equal(formatSignedUsd(-60), "-$60.00");
    assert.equal(formatSignedUsd(0), "$0.00");
    assert.equal(formatSignedUsd(null), "—");
  });
  test("quantities", () => {
    assert.equal(formatQuantity(1_500_000), "1,500,000");
    assert.equal(formatQuantity(2.5), "2.5");
    assert.equal(formatQuantity(0.000125), "0.000125");
    assert.equal(formatQuantity(0), "0");
  });
});
