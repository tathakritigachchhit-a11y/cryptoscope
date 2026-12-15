"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  addToWatchlist,
  parseWatchlist,
  removeFromWatchlist,
  serializeWatchlist,
  WATCHLIST_STORAGE_KEY,
  type WatchlistEntry,
} from "./watchlist";

/**
 * localStorage-backed watchlist store shared by every component on the page.
 * Changes made in another tab arrive through the `storage` event.
 *
 * - "loading": on the server and before hydration (localStorage isn't
 *   readable there), so server and first client render match.
 * - "unavailable": the browser blocks storage (e.g. some private modes).
 */
export type WatchlistState =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ready"; entries: WatchlistEntry[] };

const LOADING: WatchlistState = { status: "loading" };
const UNAVAILABLE: WatchlistState = { status: "unavailable" };
const CHANGE_EVENT = "cryptoscope:watchlist-change";

// useSyncExternalStore needs the same object back while nothing changed.
let cachedRaw: string | null | undefined;
let cachedState: WatchlistState = LOADING;

function readState(): WatchlistState {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(WATCHLIST_STORAGE_KEY);
  } catch {
    return UNAVAILABLE;
  }
  if (raw !== cachedRaw || cachedState.status !== "ready") {
    cachedRaw = raw;
    cachedState = { status: "ready", entries: parseWatchlist(raw) };
  }
  return cachedState;
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === WATCHLIST_STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function write(entries: WatchlistEntry[]): boolean {
  try {
    window.localStorage.setItem(WATCHLIST_STORAGE_KEY, serializeWatchlist(entries));
  } catch {
    return false; // blocked or full
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return true;
}

export type AddOutcome = "added" | "full" | "invalid" | "failed";

export function useWatchlist() {
  const state = useSyncExternalStore(subscribe, readState, () => LOADING);

  const add = useCallback((token: { address: string; symbol: string; name: string }): AddOutcome => {
    const current = readState();
    if (current.status !== "ready") return "failed";
    const result = addToWatchlist(current.entries, token);
    if (!result.ok) return result.reason;
    return write(result.entries) ? "added" : "failed";
  }, []);

  const remove = useCallback((address: string): boolean => {
    const current = readState();
    if (current.status !== "ready") return false;
    return write(removeFromWatchlist(current.entries, address));
  }, []);

  return { state, add, remove };
}
