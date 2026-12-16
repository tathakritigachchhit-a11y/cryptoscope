import type { Metadata } from "next";
import { Suspense } from "react";
import { AddPanelSkeleton, AddTokenResults, AddTokenSearch, SelectedToken } from "@/components/portfolio-add";
import { PortfolioView } from "@/components/portfolio-view";
import { SearchResultsSkeleton } from "@/components/search-results";
import { DashboardLink, SiteShell } from "@/components/site-chrome";
import { normalizeSearchQuery } from "@/lib/search";

export const metadata: Metadata = {
  title: "Portfolio · CryptoScope",
  description: "Track your Solana token holdings at current CoinGecko prices. Saved only in your browser.",
};

export default function PortfolioPage({ searchParams }: PageProps<"/portfolio">) {
  return (
    <SiteShell current="portfolio">
      <DashboardLink />
      <div className="flex flex-col gap-6">
        <Suspense fallback={null}>
          <AddFlow searchParams={searchParams} />
        </Suspense>
        {/* Holdings live in localStorage, so the view renders in the browser. */}
        <div>
          <PortfolioView />
        </div>
      </div>
    </SiteShell>
  );
}

/** Reads `?add`, `?q` and `?token` at request time; renders nothing without them. */
async function AddFlow({ searchParams }: { searchParams: PageProps<"/portfolio">["searchParams"] }) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token.trim() : "";
  const query = normalizeSearchQuery(params.q);

  if (token) {
    return (
      <Suspense key={`token:${token}`} fallback={<AddPanelSkeleton />}>
        <SelectedToken address={token} />
      </Suspense>
    );
  }
  if (params.add === undefined && !query) return null;
  return (
    <div className="flex flex-col gap-4">
      <AddTokenSearch query={query} />
      {query ? (
        <Suspense key={`results:${query}`} fallback={<SearchResultsSkeleton query={query} />}>
          <AddTokenResults query={query} />
        </Suspense>
      ) : null}
    </div>
  );
}
