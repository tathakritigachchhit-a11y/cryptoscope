import { isSolanaAddress } from "./solana";

/**
 * Personal watchlist, kept in the browser's localStorage (no account, no
 * database). Only the mint address plus the name and symbol shown when the
 * token was added are stored: prices are always fetched fresh, never saved.
 *
 * Everything read back is validated, because localStorage can be edited by
 * hand or hold data from an older version.
 */

export const WATCHLIST_STORAGE_KEY = "cryptoscope:watchlist:v1";

/** CoinGecko's Demo API returns at most 30 tokens per multi-token request. */
export const WATCHLIST_MAX = 30;

const LABEL_MAX = 64;

export type WatchlistEntry = {
  address: string;
  /** As shown when added; used only as a label if CoinGecko returns no data. */
  symbol: string;
  name: string;
  /** Unix ms */
  addedAt: number;
};

/** Trims, drops control characters and limits length. */
function cleanLabel(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, LABEL_MAX);
  return cleaned || fallback;
}

/** Parses the stored JSON. Invalid entries are dropped, never repaired into fake data. */
export function parseWatchlist(raw: string | null): WatchlistEntry[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];

  const seen = new Set<string>();
  const entries: WatchlistEntry[] = [];
  for (const item of data) {
    if (!item || typeof item !== "object") continue;
    const { address, symbol, name, addedAt } = item as Record<string, unknown>;
    if (typeof address !== "string" || !isSolanaAddress(address) || seen.has(address)) continue;
    seen.add(address);
    const sym = cleanLabel(symbol, "?");
    entries.push({
      address,
      symbol: sym,
      name: cleanLabel(name, sym),
      addedAt: typeof addedAt === "number" && Number.isFinite(addedAt) ? addedAt : 0,
    });
    if (entries.length === WATCHLIST_MAX) break;
  }
  return entries;
}

export function serializeWatchlist(entries: WatchlistEntry[]): string {
  return JSON.stringify(entries);
}

export type AddResult =
  | { ok: true; entries: WatchlistEntry[] }
  | { ok: false; reason: "invalid" | "full" };

/** Adds a token at the top of the list. Adding one already present is a no-op. */
export function addToWatchlist(
  entries: WatchlistEntry[],
  token: { address: string; symbol: string; name: string },
  now: number = Date.now(),
): AddResult {
  if (!isSolanaAddress(token.address)) return { ok: false, reason: "invalid" };
  if (entries.some((e) => e.address === token.address)) return { ok: true, entries };
  if (entries.length >= WATCHLIST_MAX) return { ok: false, reason: "full" };
  const symbol = cleanLabel(token.symbol, "?");
  return {
    ok: true,
    entries: [
      { address: token.address, symbol, name: cleanLabel(token.name, symbol), addedAt: now },
      ...entries,
    ],
  };
}

export function removeFromWatchlist(entries: WatchlistEntry[], address: string): WatchlistEntry[] {
  return entries.filter((e) => e.address !== address);
}

/**
 * Parses the `addresses` query parameter of /api/watchlist: comma-separated
 * mint addresses. Returns them de-duplicated and sorted (so the same set
 * always hits the same server cache entry), or null if anything is invalid
 * or there are too many.
 */
export function parseAddressParam(param: string | null): string[] | null {
  if (param === null || param.trim() === "") return [];
  if (param.length > WATCHLIST_MAX * 45) return null;
  const parts = param.split(",").map((p) => p.trim());
  if (parts.some((p) => !isSolanaAddress(p))) return null;
  const unique = [...new Set(parts)].sort();
  return unique.length > WATCHLIST_MAX ? null : unique;
}
