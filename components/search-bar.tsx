"use client";

import Form from "next/form";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH } from "@/lib/search";

/**
 * Submits as GET `/?q=…` (client-side navigation via next/form). Searching on
 * submit instead of on every keystroke keeps API usage low.
 */
export function SearchBar({
  initialQuery,
  hiddenFields = {},
  clearHref = "/",
  label = "Search Solana tokens",
}: {
  initialQuery: string;
  /** Extra GET params kept on submit (e.g. the compare page's selected tokens). */
  hiddenFields?: Record<string, string>;
  /** Where Clear goes when a query is showing. */
  clearHref?: string;
  label?: string;
}) {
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
    if (initialQuery) router.replace(clearHref, { scroll: false });
  }

  return (
    <Form action="" scroll={false} role="search" className="w-full">
      {Object.entries(hiddenFields).map(([name, v]) => (
        <input key={name} type="hidden" name={name} value={v} />
      ))}
      <div className="group relative flex h-12 items-center rounded-xl border border-line bg-surface pl-3.5 pr-1.5 transition-colors focus-within:border-accent/60 focus-within:ring-2 focus-within:ring-accent/20 hover:border-zinc-600">
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          className="pointer-events-none h-4 w-4 shrink-0 text-zinc-500"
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
          placeholder="Token name, symbol or mint"
          aria-label={label}
          autoComplete="off"
          spellCheck={false}
          maxLength={SEARCH_MAX_LENGTH}
          className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-base text-zinc-100 outline-none placeholder:text-zinc-500 sm:text-sm [&::-webkit-search-cancel-button]:appearance-none"
        />
        {value ? (
          <button
            type="button"
            onClick={clear}
            aria-label="Clear search"
            className="mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-zinc-100"
          >
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden>
              <path d="m6 6 8 8M14 6l-8 8" strokeLinecap="round" />
            </svg>
          </button>
        ) : null}
        <button
          type="submit"
          disabled={!canSubmit}
          className="h-9 shrink-0 rounded-lg bg-accent-strong px-4 text-sm font-medium text-white transition-colors hover:bg-[#7d52f7] disabled:cursor-not-allowed disabled:bg-raised disabled:text-zinc-500"
        >
          Search
        </button>
      </div>
    </Form>
  );
}

export function SearchBarFallback() {
  return <div className="h-12 rounded-xl border border-line bg-surface" aria-hidden />;
}
