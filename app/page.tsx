import { Suspense } from "react";
import { RefreshButton } from "@/components/refresh-button";
import { SearchBar, SearchBarFallback } from "@/components/search-bar";
import { SearchResults, SearchResultsSkeleton } from "@/components/search-results";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { SolPriceSkeleton, TrendingPoolsSkeleton } from "@/components/skeletons";
import { SolPriceCard } from "@/components/sol-price-card";
import { TrendingPools } from "@/components/trending-pools";
import { normalizeSearchQuery } from "@/lib/search";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-6 sm:px-6 sm:py-10">
      <SiteHeader
        home
        actions={
          <>
            <span className="hidden items-center gap-1.5 text-xs text-zinc-500 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Data cached ~60s
            </span>
            <RefreshButton />
          </>
        }
      />

      <main className="mt-8 flex flex-col gap-6">
        <Suspense fallback={<SearchBarFallback />}>
          <TokenSearch searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={<SolPriceSkeleton />}>
          <SolPriceCard />
        </Suspense>
        <Suspense fallback={<TrendingPoolsSkeleton />}>
          <TrendingPools />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  );
}

/** Reads `?q=` at request time; the rest of the page stays in the static shell. */
async function TokenSearch({
  searchParams,
}: {
  searchParams: PageProps<"/">["searchParams"];
}) {
  const query = normalizeSearchQuery((await searchParams).q);

  return (
    <div className="flex flex-col gap-4">
      <SearchBar initialQuery={query} />
      {query ? (
        // A new key per query shows the skeleton while each new search loads.
        <Suspense key={`results:${query}`} fallback={<SearchResultsSkeleton query={query} />}>
          <SearchResults query={query} />
        </Suspense>
      ) : null}
    </div>
  );
}
