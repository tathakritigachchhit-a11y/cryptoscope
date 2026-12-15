import { Suspense } from "react";
import { RefreshButton } from "@/components/refresh-button";
import { SearchBar, SearchBarFallback } from "@/components/search-bar";
import { SearchResults, SearchResultsSkeleton } from "@/components/search-results";
import { SiteShell } from "@/components/site-chrome";
import { SolPriceSkeleton, TrendingPoolsSkeleton } from "@/components/skeletons";
import { SolPriceCard } from "@/components/sol-price-card";
import { TrendingPools } from "@/components/trending-pools";
import { normalizeSearchQuery } from "@/lib/search";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <SiteShell home actions={<RefreshButton />}>
      <div className="flex flex-col gap-8 sm:gap-10">
        <Suspense fallback={<SearchBarFallback />}>
          <TokenSearch searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={<SolPriceSkeleton />}>
          <SolPriceCard />
        </Suspense>
        <Suspense fallback={<TrendingPoolsSkeleton />}>
          <TrendingPools />
        </Suspense>
      </div>
    </SiteShell>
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
