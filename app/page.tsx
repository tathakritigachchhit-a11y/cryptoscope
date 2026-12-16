import Link from "next/link";
import { Suspense } from "react";
import { RefreshButton } from "@/components/refresh-button";
import { SearchBar, SearchBarFallback } from "@/components/search-bar";
import { SearchResults, SearchResultsSkeleton } from "@/components/search-results";
import { SiteShell } from "@/components/site-chrome";
import { SolPriceSkeleton, TrendingPoolsSkeleton } from "@/components/skeletons";
import { SolPriceCard } from "@/components/sol-price-card";
import { TrendingPools } from "@/components/trending-pools";
import { buttonClass, cardClass, CompareIcon } from "@/components/ui";
import { normalizeSearchQuery } from "@/lib/search";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <SiteShell home actions={<RefreshButton />}>
      <div className="flex flex-col gap-8 sm:gap-10">
        <Suspense fallback={<SearchBarFallback />}>
          <TokenSearch searchParams={searchParams} />
        </Suspense>
        <CompareEntry />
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

/** Entry point to /compare, visible at every width (the header link is md+). */
function CompareEntry() {
  return (
    <div className={`${cardClass} flex items-center justify-between gap-4 px-4 py-3 sm:px-5`}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent-soft">
          <CompareIcon />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-100">Compare tokens</p>
          <p className="text-xs leading-relaxed text-zinc-500">Put 2–4 Solana tokens side by side.</p>
        </div>
      </div>
      <Link href="/compare" data-testid="compare-entry" className={buttonClass.secondary}>
        Compare
      </Link>
    </div>
  );
}
