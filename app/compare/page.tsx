import type { Metadata } from "next";
import { Suspense } from "react";
import {
  ComparePanel,
  ComparePanelSkeleton,
  CompareHeader,
  CompareResultsSkeleton,
  CompareSearchResults,
  SelectionNotices,
} from "@/components/compare-view";
import { RefreshButton } from "@/components/refresh-button";
import { SearchBar, SearchBarFallback } from "@/components/search-bar";
import { DashboardLink, SiteShell } from "@/components/site-chrome";
import { cardClass, SectionHeader, skeletonClass } from "@/components/ui";
import { COMPARE_MAX, compareHref, parseCompareParam } from "@/lib/compare";
import { normalizeSearchQuery } from "@/lib/search";

export const metadata: Metadata = {
  title: "Compare tokens · CryptoScope",
  description: "Compare 2–4 Solana tokens side by side with CoinGecko data.",
};

export default function ComparePage({ searchParams }: PageProps<"/compare">) {
  return (
    <SiteShell current="compare" actions={<RefreshButton />}>
      <DashboardLink />
      <Suspense fallback={<CompareFallback />}>
        <CompareContent searchParams={searchParams} />
      </Suspense>
    </SiteShell>
  );
}

/** Reads `?tokens=` and `?q=` at request time. */
async function CompareContent({ searchParams }: { searchParams: PageProps<"/compare">["searchParams"] }) {
  const params = await searchParams;
  const selection = parseCompareParam(params.tokens);
  const query = normalizeSearchQuery(params.q);
  const { addresses } = selection;
  const full = addresses.length >= COMPARE_MAX;

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <CompareHeader selection={selection} query={query} />
        <SelectionNotices selection={selection} />
        {/* A new key per selection shows the skeleton while new figures load. */}
        <Suspense
          key={`compare:${addresses.join(",")}`}
          fallback={<ComparePanelSkeleton count={addresses.length} />}
        >
          <ComparePanel addresses={addresses} query={query} />
        </Suspense>
      </div>

      <section aria-label="Add tokens" className="flex flex-col">
        <SectionHeader
          title="Add a token"
          description="Search by name, symbol or mint address. Pasting the mint address is the surest way to get the exact token."
        />
        {full ? (
          <p data-testid="compare-full" className={`${cardClass} px-4 py-3 text-sm text-zinc-400 sm:px-5`}>
            The comparison is full ({COMPARE_MAX} tokens). Remove one to add another.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            <SearchBar
              initialQuery={query}
              hiddenFields={addresses.length ? { tokens: addresses.join(",") } : {}}
              clearHref={compareHref(addresses)}
              label="Search Solana tokens to compare"
            />
            {query ? (
              <Suspense key={`results:${query}`} fallback={<CompareResultsSkeleton query={query} />}>
                <CompareSearchResults query={query} addresses={addresses} />
              </Suspense>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}

function CompareFallback() {
  return (
    <div className="flex flex-col gap-4" aria-busy aria-label="Loading comparison">
      <div className={`h-8 w-56 ${skeletonClass}`} />
      <div className={`h-4 w-full max-w-lg ${skeletonClass}`} />
      <div className={`${cardClass} h-40`} />
      <SearchBarFallback />
    </div>
  );
}
