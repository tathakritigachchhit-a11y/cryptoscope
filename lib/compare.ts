import { isSolanaAddress } from "./solana";

/**
 * Token comparison state lives in the URL (`/compare?tokens=<mint>,<mint>`),
 * so a comparison can be shared or bookmarked and needs no storage. Tokens
 * are identified only by mint address, never by name or symbol, so
 * look-alike tokens with the same name can't be confused.
 */

export const COMPARE_MIN = 2;
export const COMPARE_MAX = 4;

/** Upper bound on parts read from the URL, so a huge param costs nothing. */
const MAX_PARTS = 20;

export type CompareSelection = {
  /** Valid, unique mint addresses in the order they were added (at most COMPARE_MAX). */
  addresses: string[];
  /** Parts that are not valid Solana mint addresses (ignored; no API request). */
  invalid: number;
  /** Repeated addresses that were dropped. */
  duplicates: number;
  /** Valid addresses beyond COMPARE_MAX that were dropped. */
  overLimit: number;
};

/** Parses the `tokens` search param. Nothing invalid ever reaches the API. */
export function parseCompareParam(raw: string | string[] | undefined): CompareSelection {
  const value = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const parts = value
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  const addresses: string[] = [];
  let invalid = Math.max(0, parts.length - MAX_PARTS);
  let duplicates = 0;
  let overLimit = 0;

  for (const part of parts.slice(0, MAX_PARTS)) {
    if (!isSolanaAddress(part)) invalid += 1;
    else if (addresses.includes(part)) duplicates += 1;
    else if (addresses.length >= COMPARE_MAX) overLimit += 1;
    else addresses.push(part);
  }
  return { addresses, invalid, duplicates, overLimit };
}

/** Link to the compare page for a selection, optionally keeping a search query. */
export function compareHref(addresses: string[], query = ""): string {
  const params: string[] = [];
  // Base58 addresses are URL-safe; commas are left readable.
  if (addresses.length) params.push(`tokens=${addresses.join(",")}`);
  if (query) params.push(`q=${encodeURIComponent(query)}`);
  return params.length ? `/compare?${params.join("&")}` : "/compare";
}

export type AddOutcome = "added" | "duplicate" | "full" | "invalid";

/** Adds a token to the end of the selection; duplicates and a full list are refused. */
export function addToCompare(
  addresses: string[],
  address: string,
): { outcome: AddOutcome; addresses: string[] } {
  if (!isSolanaAddress(address)) return { outcome: "invalid", addresses };
  if (addresses.includes(address)) return { outcome: "duplicate", addresses };
  if (addresses.length >= COMPARE_MAX) return { outcome: "full", addresses };
  return { outcome: "added", addresses: [...addresses, address] };
}

export function removeFromCompare(addresses: string[], address: string): string[] {
  return addresses.filter((a) => a !== address);
}
