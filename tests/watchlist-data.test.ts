import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import {
  buildWatchlistData,
  listedCoinIds,
  type CoinMarketResponse,
  type MultiTokensResponse,
} from "@/lib/watchlist-data";

// Recorded CoinGecko responses (see tests/fixtures/README.md).
const fixture = <T>(name: string): T =>
  JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8")) as T;
const multi = fixture<MultiTokensResponse>("multi-tokens.json");
const market = fixture<CoinMarketResponse>("simple-price.json");

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const FAKE_BONK = "BonkUg9t46HnxF4erZzmnB4Ae6oEcDS4V66zqUoUhwWY";
const NO_TOKEN = "11111111111111111111111111111112";
const requested = [BONK, USDC, FAKE_BONK, NO_TOKEN];

describe("buildWatchlistData with recorded responses", () => {
  const data = buildWatchlistData(requested, multi, market, 123);
  const byAddress = new Map(data.tokens.map((t) => [t.address, t]));

  test("addresses CoinGecko didn't return are reported as missing", () => {
    assert.deepEqual(data.missing, [NO_TOKEN]);
    assert.equal(data.tokens.length, 3);
    assert.equal(data.fetchedAt, 123);
  });

  test("listed tokens: on-chain price, CoinGecko logo and market 24h change", () => {
    const bonk = byAddress.get(BONK)!;
    assert.equal(bonk.coingeckoId, "bonk");
    assert.equal(bonk.priceUsd, 0.000001814514256);
    assert.equal(bonk.logo?.source, "coingecko");
    assert.deepEqual(bonk.change24h, { value: market.bonk.usd_24h_change, source: "market" });
  });

  test("USDC gets the market change, not its top pool (a look-alike pool where USDC is the quote token)", () => {
    const usdc = byAddress.get(USDC)!;
    assert.equal(usdc.change24h?.source, "market");
    assert.equal(usdc.change24h?.value, market["usd-coin"].usd_24h_change);
  });

  test("unlisted look-alike: community logo, top-pool change (it is the base token)", () => {
    const fake = byAddress.get(FAKE_BONK)!;
    assert.equal(fake.coingeckoId, null);
    assert.equal(fake.logo?.source, "community");
    assert.equal(fake.change24h?.source, "pool");
    assert.equal(fake.change24h?.poolName, "Bonk / USDC");
    assert.equal(fake.change24h?.value, 0.047);
  });

  test("only listed ids are sent to /simple/price", () => {
    assert.deepEqual(listedCoinIds(multi), ["bonk", "usd-coin"]);
  });
});

describe("missing data stays missing", () => {
  test("without market data, a listed token whose top pool has it as quote token shows no change", () => {
    const data = buildWatchlistData(requested, multi, null, 0);
    const usdc = data.tokens.find((t) => t.address === USDC)!;
    assert.equal(usdc.change24h, null);
    assert.equal(data.marketChangeUnavailable, true);
    // BONK is the base token of its top pool, so the pool change is used instead.
    assert.equal(data.tokens.find((t) => t.address === BONK)!.change24h?.source, "pool");
  });

  test("null or absent fields become null, never 0 or a guess", () => {
    const data = buildWatchlistData(
      [BONK],
      {
        data: [
          {
            id: `solana_${BONK}`,
            attributes: { address: BONK, name: null, symbol: null, coingecko_coin_id: null, image_url: "https://evil.example/x.png", price_usd: null },
          },
        ],
      },
      null,
      0,
    );
    assert.deepEqual(data.tokens[0], {
      address: BONK,
      name: "Unknown token",
      symbol: "?",
      coingeckoId: null,
      logo: null,
      priceUsd: null,
      change24h: null,
    });
    assert.equal(data.marketChangeUnavailable, false);
  });

  test("tokens that weren't requested are ignored; empty responses are handled", () => {
    assert.deepEqual(buildWatchlistData([USDC], multi, market, 0).tokens.map((t) => t.address), [USDC]);
    assert.deepEqual(buildWatchlistData([BONK], {}, null, 0), {
      tokens: [],
      missing: [BONK],
      marketChangeUnavailable: false,
      fetchedAt: 0,
    });
  });

  test("ids that aren't plain CoinGecko ids are never sent", () => {
    const ids = listedCoinIds({
      data: [
        { id: "a", attributes: { address: BONK, name: "", symbol: "", coingecko_coin_id: "bonk&x=1", price_usd: null } },
        { id: "b", attributes: { address: USDC, name: "", symbol: "", coingecko_coin_id: "usd-coin", price_usd: null } },
      ],
    });
    assert.deepEqual(ids, ["usd-coin"]);
  });
});
