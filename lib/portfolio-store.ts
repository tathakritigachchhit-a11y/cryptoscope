"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  editHolding,
  parsePortfolio,
  PORTFOLIO_STORAGE_KEY,
  removeHolding,
  saveHolding,
  serializePortfolio,
  type Holding,
} from "./portfolio";

/**
 * localStorage-backed portfolio store (same pattern as the watchlist store).
 * Changes made in another tab arrive through the `storage` event.
 *
 * - "loading": on the server and before hydration, so the first render matches.
 * - "unavailable": the browser blocks storage (e.g. some private modes).
 */
export type PortfolioState =
  | { status: "loading" }
  | { status: "unavailable" }
  | { status: "ready"; holdings: Holding[] };

const LOADING: PortfolioState = { status: "loading" };
const UNAVAILABLE: PortfolioState = { status: "unavailable" };
const CHANGE_EVENT = "cryptoscope:portfolio-change";

let cachedRaw: string | null | undefined;
let cachedState: PortfolioState = LOADING;

function readState(): PortfolioState {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(PORTFOLIO_STORAGE_KEY);
  } catch {
    return UNAVAILABLE;
  }
  if (raw !== cachedRaw || cachedState.status !== "ready") {
    cachedRaw = raw;
    cachedState = { status: "ready", holdings: parsePortfolio(raw) };
  }
  return cachedState;
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === PORTFOLIO_STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function write(holdings: Holding[]): boolean {
  try {
    window.localStorage.setItem(PORTFOLIO_STORAGE_KEY, serializePortfolio(holdings));
  } catch {
    return false; // blocked or full
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  return true;
}

export type SaveOutcome = "added" | "updated" | "full" | "invalid" | "failed";

type Amounts = { quantity: number; avgPriceUsd: number };

export function usePortfolio() {
  const state = useSyncExternalStore(subscribe, readState, () => LOADING);

  const save = useCallback(
    (token: { address: string; symbol: string; name: string }, amounts: Amounts): SaveOutcome => {
      const current = readState();
      if (current.status !== "ready") return "failed";
      const existed = current.holdings.some((h) => h.address === token.address);
      const result = saveHolding(current.holdings, token, amounts);
      if (!result.ok) return result.reason === "full" ? "full" : "invalid";
      if (!write(result.holdings)) return "failed";
      return existed ? "updated" : "added";
    },
    [],
  );

  const edit = useCallback((address: string, amounts: Amounts): boolean => {
    const current = readState();
    if (current.status !== "ready") return false;
    const result = editHolding(current.holdings, address, amounts);
    return result.ok && write(result.holdings);
  }, []);

  const remove = useCallback((address: string): boolean => {
    const current = readState();
    if (current.status !== "ready") return false;
    return write(removeHolding(current.holdings, address));
  }, []);

  return { state, save, edit, remove };
}
