"use client";

import Form from "next/form";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH } from "@/lib/search";

/**
 * Submits as GET `/?q=…` (client-side navigation via next/form). Searching on
 * submit instead of on every keystroke keeps API usage low.
 */
export function SearchBar({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(initialQuery);
  // Keep the input in sync when the URL query changes (search, clear,
  // back/forward) without remounting, so focus is preserved.
  const [syncedQuery, setSyncedQuery] = useState(initialQuery);
  if (syncedQuery !== initialQuery) {
    setSyncedQuery(initialQuery);
    setValue(initialQuery);
  }
  const canSubmit = value.trim().length >= SEARCH_MIN_LENGTH;

  function clear() {
    setValue("");
    inputRef.current?.focus();
    if (initialQuery) router.replace("/", { scroll: false });
  }

  return (
    <Form action="" scroll={false} role="search" className="w-full">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
            aria-hidden
          >
            <circle cx="9" cy="9" r="5.5" />
            <path d="m13.5 13.5 3 3" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            name="q"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Search Solana tokens by name, symbol or address"
            aria-label="Search Solana tokens"
            autoComplete="off"
            spellCheck={false}
            maxLength={SEARCH_MAX_LENGTH}
            className="h-11 w-full rounded-xl border border-white/[0.08] bg-white/[0.03] pl-10 pr-10 text-sm text-zinc-100 placeholder:text-zinc-500 outline-none transition focus:border-violet-400/50 focus:bg-white/[0.05] focus:ring-2 focus:ring-violet-500/20 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {value ? (
            <button
              type="button"
              onClick={clear}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-zinc-400 transition hover:bg-white/[0.08] hover:text-zinc-100"
            >
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden>
                <path d="m6 6 8 8M14 6l-8 8" strokeLinecap="round" />
              </svg>
            </button>
          ) : null}
        </div>
        <button
          type="submit"
          disabled={!canSubmit}
          className="h-11 shrink-0 rounded-xl bg-gradient-to-br from-[#9945FF] to-[#6d6cf7] px-4 text-sm font-medium text-white shadow-[0_0_20px_-6px_rgba(153,69,255,0.7)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none sm:px-5"
        >
          Search
        </button>
      </div>
    </Form>
  );
}

export function SearchBarFallback() {
  return (
    <div className="flex gap-2" aria-hidden>
      <div className="h-11 flex-1 rounded-xl border border-white/[0.08] bg-white/[0.03]" />
      <div className="h-11 w-[84px] rounded-xl bg-white/[0.06]" />
    </div>
  );
}
