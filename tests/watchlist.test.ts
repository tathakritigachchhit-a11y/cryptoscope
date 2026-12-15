import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  addToWatchlist,
  parseAddressParam,
  parseWatchlist,
  removeFromWatchlist,
  serializeWatchlist,
  WATCHLIST_MAX,
  type WatchlistEntry,
} from "@/lib/watchlist";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

// Distinct valid-format addresses for capacity tests.
const fakeAddress = (i: number) => `${"1".repeat(40)}${String(i).padStart(4, "A").replace(/0/g, "z")}`;

describe("parseWatchlist", () => {
  test("empty, missing or corrupt storage gives an empty list", () => {
    assert.deepEqual(parseWatchlist(null), []);
    assert.deepEqual(parseWatchlist(""), []);
    assert.deepEqual(parseWatchlist("{not json"), []);
    assert.deepEqual(parseWatchlist('{"address":"x"}'), []);
  });

  test("round-trips saved entries", () => {
    const entries: WatchlistEntry[] = [{ address: BONK, symbol: "Bonk", name: "Bonk", addedAt: 1 }];
    assert.deepEqual(parseWatchlist(serializeWatchlist(entries)), entries);
  });

  test("drops invalid addresses and duplicates, keeps order", () => {
    const raw = JSON.stringify([
      { address: USDC, symbol: "USDC", name: "USD Coin", addedAt: 2 },
      { address: "not-an-address", symbol: "X", name: "X", addedAt: 3 },
      { address: "0OIl" + BONK.slice(4), symbol: "BAD", name: "bad base58", addedAt: 3 },
      { address: BONK, symbol: "Bonk", name: "Bonk", addedAt: 1 },
      { address: USDC, symbol: "DUP", name: "duplicate", addedAt: 4 },
      null,
      42,
    ]);
    assert.deepEqual(
      parseWatchlist(raw).map((e) => e.symbol),
      ["USDC", "Bonk"],
    );
  });

  test("cleans labels without inventing data", () => {
    const raw = JSON.stringify([
      { address: BONK, symbol: "  Bo\u0000nk\n ", name: "x".repeat(200), addedAt: "yesterday" },
      { address: USDC },
    ]);
    const [bonk, usdc] = parseWatchlist(raw);
    assert.equal(bonk.symbol, "Bonk");
    assert.equal(bonk.name.length, 64);
    assert.equal(bonk.addedAt, 0);
    assert.equal(usdc.symbol, "?");
    assert.equal(usdc.name, "?");
  });

  test(`keeps at most ${WATCHLIST_MAX} entries`, () => {
    const raw = JSON.stringify(
      Array.from({ length: WATCHLIST_MAX + 5 }, (_, i) => ({ address: fakeAddress(i), symbol: `T${i}`, name: `T${i}`, addedAt: i })),
    );
    assert.equal(parseWatchlist(raw).length, WATCHLIST_MAX);
  });
});

describe("add and remove", () => {
  test("adds newest first; adding twice is a no-op", () => {
    const a = addToWatchlist([], { address: BONK, symbol: "Bonk", name: "Bonk" }, 10);
    assert.ok(a.ok);
    const b = addToWatchlist(a.entries, { address: USDC, symbol: "USDC", name: "USD Coin" }, 20);
    assert.ok(b.ok);
    assert.deepEqual(b.entries.map((e) => e.address), [USDC, BONK]);
    const c = addToWatchlist(b.entries, { address: BONK, symbol: "Bonk", name: "Bonk" }, 30);
    assert.ok(c.ok);
    assert.equal(c.entries, b.entries);
  });

  test("rejects invalid addresses", () => {
    assert.deepEqual(addToWatchlist([], { address: "abc", symbol: "A", name: "A" }), { ok: false, reason: "invalid" });
  });

  test("refuses to grow past the limit", () => {
    const full = Array.from({ length: WATCHLIST_MAX }, (_, i) => ({ address: fakeAddress(i), symbol: "T", name: "T", addedAt: i }));
    assert.deepEqual(addToWatchlist(full, { address: BONK, symbol: "Bonk", name: "Bonk" }), { ok: false, reason: "full" });
  });

  test("removes only the given token", () => {
    const entries: WatchlistEntry[] = [
      { address: USDC, symbol: "USDC", name: "USD Coin", addedAt: 2 },
      { address: BONK, symbol: "Bonk", name: "Bonk", addedAt: 1 },
    ];
    assert.deepEqual(removeFromWatchlist(entries, USDC).map((e) => e.address), [BONK]);
    assert.equal(removeFromWatchlist(entries, "unknown").length, 2);
  });
});

describe("parseAddressParam (/api/watchlist input)", () => {
  test("empty means no lookup", () => {
    assert.deepEqual(parseAddressParam(null), []);
    assert.deepEqual(parseAddressParam(""), []);
  });

  test("de-duplicates and sorts so equal sets share a cache entry", () => {
    assert.deepEqual(parseAddressParam(`${USDC},${BONK},${USDC}`), [BONK, USDC].sort());
  });

  test("rejects any invalid address or too many", () => {
    assert.equal(parseAddressParam(`${BONK},nope`), null);
    assert.equal(parseAddressParam(`${BONK},`), null);
    assert.equal(parseAddressParam(`${BONK}/../x`), null);
    const tooMany = Array.from({ length: WATCHLIST_MAX + 1 }, (_, i) => fakeAddress(i)).join(",");
    assert.equal(parseAddressParam(tooMany), null);
  });
});
