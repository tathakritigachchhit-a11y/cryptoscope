import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import {
  addToCompare,
  COMPARE_MAX,
  compareHref,
  parseCompareParam,
  removeFromCompare,
} from "@/lib/compare";
import { buildCompareData } from "@/lib/compare-data";
import { buildWatchlistData, type CoinMarketResponse, type MultiTokensResponse } from "@/lib/watchlist-data";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const FAKE_BONK = "BonkUg9t46HnxF4erZzmnB4Ae6oEcDS4V66zqUoUhwWY";
const NO_TOKEN = "11111111111111111111111111111112";
const JUP = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
const SOL = "So11111111111111111111111111111111111111112";

describe("parseCompareParam", () => {
  test("empty or missing param selects nothing", () => {
    for (const raw of [undefined, "", " , ,"]) {
      assert.deepEqual(parseCompareParam(raw), { addresses: [], invalid: 0, duplicates: 0, overLimit: 0 });
    }
  });

  test("keeps the order tokens were added in", () => {
    assert.deepEqual(parseCompareParam(`${USDC},${BONK}`).addresses, [USDC, BONK]);
  });

  test("invalid mint addresses are counted and never selected", () => {
    const sel = parseCompareParam(`${BONK},not-a-mint,0OIl${"1".repeat(40)},${USDC}`);
    assert.deepEqual(sel.addresses, [BONK, USDC]);
    assert.equal(sel.invalid, 2);
  });

  test("addresses are case-sensitive (base58), so a lowercased mint is a different token", () => {
    const sel = parseCompareParam(`${BONK},${BONK.toLowerCase()}`);
    assert.equal(sel.duplicates, 0);
  });

  test("duplicates are dropped", () => {
    const sel = parseCompareParam(`${BONK},${USDC},${BONK}`);
    assert.deepEqual(sel.addresses, [BONK, USDC]);
    assert.equal(sel.duplicates, 1);
  });

  test(`at most ${COMPARE_MAX} tokens; extras are reported`, () => {
    const sel = parseCompareParam([BONK, USDC, FAKE_BONK, JUP, SOL].join(","));
    assert.deepEqual(sel.addresses, [BONK, USDC, FAKE_BONK, JUP]);
    assert.equal(sel.overLimit, 1);
  });

  test("repeated params are merged; a huge param is bounded", () => {
    assert.deepEqual(parseCompareParam([BONK, USDC]).addresses, [BONK, USDC]);
    const sel = parseCompareParam(Array(500).fill("x").join(","));
    assert.equal(sel.addresses.length, 0);
    assert.equal(sel.invalid, 500);
  });
});

describe("selection changes", () => {
  test("add appends; duplicate, full and invalid are refused", () => {
    assert.deepEqual(addToCompare([BONK], USDC), { outcome: "added", addresses: [BONK, USDC] });
    assert.equal(addToCompare([BONK], BONK).outcome, "duplicate");
    assert.equal(addToCompare([BONK, USDC, FAKE_BONK, JUP], SOL).outcome, "full");
    assert.equal(addToCompare([BONK], "bonk").outcome, "invalid");
  });

  test("a look-alike with the same name is a different token", () => {
    assert.equal(addToCompare([BONK], FAKE_BONK).outcome, "added");
  });

  test("remove", () => {
    assert.deepEqual(removeFromCompare([BONK, USDC, JUP], USDC), [BONK, JUP]);
  });

  test("compareHref", () => {
    assert.equal(compareHref([]), "/compare");
    assert.equal(compareHref([BONK, USDC]), `/compare?tokens=${BONK},${USDC}`);
    assert.equal(compareHref([BONK], "a b&c"), `/compare?tokens=${BONK}&q=a%20b%26c`);
    assert.equal(compareHref([], "bonk"), "/compare?q=bonk");
  });
});

// Recorded CoinGecko responses (see tests/fixtures/README.md).
const fixture = <T>(name: string): T =>
  JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8")) as T;
const multi = fixture<MultiTokensResponse>("multi-tokens.json");
const market = fixture<CoinMarketResponse>("simple-price.json");

describe("buildCompareData with recorded responses", () => {
  const requested = [FAKE_BONK, BONK, USDC, NO_TOKEN];
  const data = buildCompareData(requested, multi, market, 42);
  const by = new Map(data.tokens.map((t) => [t.address, t]));

  test("columns follow the requested order; unknown addresses are missing", () => {
    assert.deepEqual(data.tokens.map((t) => t.address), [FAKE_BONK, BONK, USDC]);
    assert.deepEqual(data.missing, [NO_TOKEN]);
    assert.equal(data.fetchedAt, 42);
  });

  test("metrics are CoinGecko's on-chain figures, unchanged", () => {
    const usdc = by.get(USDC)!;
    assert.equal(usdc.priceUsd, 1.0021774041);
    assert.equal(usdc.volume24hUsd, 543381543.75155);
    assert.equal(usdc.marketCapUsd, 69409452520.4957);
    assert.equal(usdc.fdvUsd, 7841959077.94994);
    assert.ok(usdc.liquidityUsd! > 294_926_176 && usdc.liquidityUsd! < 294_926_177);
  });

  test("a value CoinGecko doesn't report stays null (shown as —), never 0", () => {
    const fake = by.get(FAKE_BONK)!;
    assert.equal(fake.marketCapUsd, null);
    assert.equal(fake.fdvUsd, 3280340.25589154);
  });

  test("the unlisted look-alike stays separate from the real token", () => {
    const fake = by.get(FAKE_BONK)!;
    const real = by.get(BONK)!;
    assert.equal(fake.symbol, real.symbol);
    assert.equal(fake.coingeckoId, null);
    assert.equal(real.coingeckoId, "bonk");
    assert.equal(fake.logo?.source, "community");
    assert.equal(real.logo?.source, "coingecko");
  });

  test("name, logo, price and 24h change match the watchlist exactly", () => {
    const watch = buildWatchlistData(requested, multi, market, 42);
    for (const w of watch.tokens) {
      const c = by.get(w.address)!;
      assert.deepEqual(
        { address: c.address, name: c.name, symbol: c.symbol, coingeckoId: c.coingeckoId, logo: c.logo, priceUsd: c.priceUsd, change24h: c.change24h },
        w,
        w.address,
      );
    }
  });

  test("market data unavailable: listed tokens fall back, flagged", () => {
    const d = buildCompareData([BONK, USDC], multi, null, 1);
    assert.equal(d.marketChangeUnavailable, true);
    assert.notEqual(d.tokens[0].change24h?.source, "market");
  });

  test("missing fields in the response are null, not 0", () => {
    const stripped: MultiTokensResponse = {
      data: [{ id: "solana_" + JUP, attributes: { address: JUP, name: "Jupiter", symbol: "JUP", coingecko_coin_id: null, price_usd: null } }],
    };
    const [t] = buildCompareData([JUP], stripped, null, 1).tokens;
    assert.deepEqual(
      [t.priceUsd, t.volume24hUsd, t.liquidityUsd, t.marketCapUsd, t.fdvUsd, t.change24h],
      [null, null, null, null, null, null],
    );
  });
});
