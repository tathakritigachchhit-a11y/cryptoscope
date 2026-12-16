import { isSolanaAddress } from "./solana";
import { WATCHLIST_MAX } from "./watchlist";

/**
 * Manual portfolio, kept only in the browser's localStorage (no wallet, no
 * account, no database). Each holding is a mint address plus the quantity and
 * average purchase price the user typed. Quantities and purchase prices never
 * leave the browser: to price holdings, only mint addresses are sent to
 * CryptoScope's server (see lib/token-prices.ts).
 *
 * Everything read back is validated, because localStorage can be edited by
 * hand or hold data from an older version.
 */

export const PORTFOLIO_STORAGE_KEY = "cryptoscope:portfolio:v1";

/** Holdings are priced in one multi-token request, which takes at most 30 tokens. */
export const PORTFOLIO_MAX = WATCHLIST_MAX;

/** Upper bound for typed amounts: far above any real holding, keeps maths finite. */
export const AMOUNT_MAX = 1e15;

const LABEL_MAX = 64;

export type Holding = {
  address: string;
  /** As shown when added; used as a label if CoinGecko returns no data. */
  symbol: string;
  name: string;
  /** Number of tokens held (>= 0). */
  quantity: number;
  /** Average purchase price per token in USD (>= 0; 0 = received for free). */
  avgPriceUsd: number;
  /** Unix ms */
  addedAt: number;
  updatedAt: number;
};

function cleanLabel(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, LABEL_MAX);
  return cleaned || fallback;
}

const isAmount = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= AMOUNT_MAX;

const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

/** Parses stored JSON. Invalid holdings are dropped, never repaired into made-up values. */
export function parsePortfolio(raw: string | null): Holding[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];

  const seen = new Set<string>();
  const holdings: Holding[] = [];
  for (const item of data) {
    if (!item || typeof item !== "object") continue;
    const h = item as Record<string, unknown>;
    if (typeof h.address !== "string" || !isSolanaAddress(h.address) || seen.has(h.address)) continue;
    if (!isAmount(h.quantity) || !isAmount(h.avgPriceUsd)) continue;
    seen.add(h.address);
    const symbol = cleanLabel(h.symbol, "?");
    holdings.push({
      address: h.address,
      symbol,
      name: cleanLabel(h.name, symbol),
      quantity: h.quantity,
      avgPriceUsd: h.avgPriceUsd,
      addedAt: isTime(h.addedAt) ? h.addedAt : 0,
      updatedAt: isTime(h.updatedAt) ? h.updatedAt : 0,
    });
    if (holdings.length === PORTFOLIO_MAX) break;
  }
  return holdings;
}

export function serializePortfolio(holdings: Holding[]): string {
  return JSON.stringify(holdings);
}

/**
 * Parses a typed amount: plain decimals ("1500", "0.00002", ".5") or
 * comma-grouped thousands ("1,500,000.25"). Anything else, including
 * negatives, exponents and "1,5", is rejected rather than guessed at.
 */
export function parseAmount(input: string): number | null {
  const s = input.trim().replace(/\s+/g, "");
  if (!s || s.length > 32) return null;
  let plain: string;
  if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) plain = s.replace(/,/g, "");
  else if (/^(\d+\.?\d*|\.\d+)$/.test(s)) plain = s;
  else return null;
  const n = Number(plain);
  return Number.isFinite(n) && n >= 0 && n <= AMOUNT_MAX ? n : null;
}

export type HoldingInput = { quantity: string; avgPriceUsd: string };

export type ValidatedInput =
  | { ok: true; quantity: number; avgPriceUsd: number }
  | { ok: false; errors: { quantity?: string; avgPriceUsd?: string } };

/** Form validation. Quantity must be above 0; a purchase price of 0 is allowed (airdrops). */
export function validateHoldingInput(input: HoldingInput): ValidatedInput {
  const errors: { quantity?: string; avgPriceUsd?: string } = {};
  const quantity = parseAmount(input.quantity);
  const avgPriceUsd = parseAmount(input.avgPriceUsd);
  if (!input.quantity.trim()) errors.quantity = "Enter the quantity you hold.";
  else if (quantity === null) errors.quantity = "Enter a number such as 1500 or 0.25.";
  else if (quantity === 0) errors.quantity = "Quantity must be more than 0.";
  if (!input.avgPriceUsd.trim()) errors.avgPriceUsd = "Enter your average purchase price in USD.";
  else if (avgPriceUsd === null) errors.avgPriceUsd = "Enter a USD amount such as 0.00002 or 150.";
  if (errors.quantity || errors.avgPriceUsd || quantity === null || avgPriceUsd === null) {
    return { ok: false, errors };
  }
  return { ok: true, quantity, avgPriceUsd };
}

export type SaveResult =
  | { ok: true; holdings: Holding[] }
  | { ok: false; reason: "invalid" | "full" | "not_found" };

/**
 * Adds a holding at the top, or updates it if the token is already held (one
 * holding per mint address, so look-alike tokens never merge with real ones).
 */
export function saveHolding(
  holdings: Holding[],
  token: { address: string; symbol: string; name: string },
  amounts: { quantity: number; avgPriceUsd: number },
  now: number = Date.now(),
): SaveResult {
  if (!isSolanaAddress(token.address) || !isAmount(amounts.quantity) || !isAmount(amounts.avgPriceUsd)) {
    return { ok: false, reason: "invalid" };
  }
  const existing = holdings.find((h) => h.address === token.address);
  if (existing) {
    return {
      ok: true,
      holdings: holdings.map((h) =>
        h.address === token.address ? { ...h, ...amounts, updatedAt: now } : h,
      ),
    };
  }
  if (holdings.length >= PORTFOLIO_MAX) return { ok: false, reason: "full" };
  const symbol = cleanLabel(token.symbol, "?");
  return {
    ok: true,
    holdings: [
      { address: token.address, symbol, name: cleanLabel(token.name, symbol), ...amounts, addedAt: now, updatedAt: now },
      ...holdings,
    ],
  };
}

/** Updates quantity and price of a holding that exists. */
export function editHolding(
  holdings: Holding[],
  address: string,
  amounts: { quantity: number; avgPriceUsd: number },
  now: number = Date.now(),
): SaveResult {
  const existing = holdings.find((h) => h.address === address);
  if (!existing) return { ok: false, reason: "not_found" };
  return saveHolding(holdings, existing, amounts, now);
}

export function removeHolding(holdings: Holding[], address: string): Holding[] {
  return holdings.filter((h) => h.address !== address);
}
