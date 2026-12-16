import Link from "next/link";
import { getWatchlistTokens, searchSolanaTokens } from "@/lib/coingecko";
import { SEARCH_MIN_LENGTH } from "@/lib/search";
import { isSolanaAddress } from "@/lib/solana";
import { AddHoldingPanel } from "./add-holding-panel";
import { ErrorCard } from "./error-card";
import { SearchBar } from "./search-bar";
import { shortAddress, TokenCell } from "./token-cell";
import { buttonClass, Card, cardClass, skeletonClass } from "./ui";

/*
 * Server side of the portfolio's add flow, driven by the URL:
 *   /portfolio?add=1&q=bonk   search (the dashboard's cached token search)
 *   /portfolio?token=<mint>   quantity/price form for that token
 * Only the search text and a mint address reach the server; the holding is
 * saved in the browser. Links that change the URL are not prefetched, so no
 * CoinGecko request is made for a token nobody picked.
 */

export function AddTokenSearch({ query }: { query: string }) {
  return (
    <Card as="section" aria-label="Add a token" data-testid="add-token" className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-white">Add a token</h2>
          <p className="mt-0.5 text-sm text-zinc-500">
            Search by name, symbol or mint address. Pasting the mint address is the surest way to get the exact token.
          </p>
        </div>
        <Link href="/portfolio" scroll={false} className={`${buttonClass.ghost} h-9 shrink-0 px-2.5`}>
          Close
        </Link>
      </div>
      <div className="mt-4">
        <SearchBar
          initialQuery={query}
          hiddenFields={{ add: "1" }}
          clearHref="/portfolio?add=1"
          label="Search Solana tokens to add"
        />
      </div>
    </Card>
  );
}

export async function AddTokenResults({ query }: { query: string }) {
  if (query.length < SEARCH_MIN_LENGTH) {
    return (
      <p className={`${cardClass} px-4 py-3 text-sm text-zinc-400 sm:px-5`}>
        Type at least {SEARCH_MIN_LENGTH} characters to search.
      </p>
    );
  }
  const result = await searchSolanaTokens(query);
  if (!result.ok) return <ErrorCard title="Search failed" code={result.code} />;
  const { results } = result.data;
  if (results.length === 0) {
    return (
      <Card className="px-5 py-6 text-center">
        <p className="text-sm font-medium text-zinc-200">No Solana tokens found for &ldquo;{query}&rdquo;</p>
        <p className="mt-1 text-sm text-zinc-500">Try a different name or symbol, or paste a token mint address.</p>
      </Card>
    );
  }
  return (
    <Card as="section" aria-label="Tokens to add" className="overflow-hidden">
      <ul className="divide-y divide-line-soft">
        {results.map((t) => (
          <li key={t.address} data-testid="add-result" className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <div className="min-w-0 flex-1">
              <TokenCell token={t} />
            </div>
            <Link
              href={`/portfolio?token=${t.address}`}
              prefetch={false}
              scroll={false}
              aria-label={`Select ${t.symbol} (${shortAddress(t.address)})`}
              data-testid="add-select"
              className={`${buttonClass.secondary} border-accent/40 text-white hover:border-accent/70`}
            >
              Select
            </Link>
          </li>
        ))}
      </ul>
      <p className="border-t border-line-soft px-4 py-2.5 text-xs leading-relaxed text-zinc-500 sm:px-5">
        Results include unlisted tokens, which may be look-alikes. Each holding is tied to its mint address.
      </p>
    </Card>
  );
}

export async function SelectedToken({ address }: { address: string }) {
  if (!isSolanaAddress(address)) {
    return (
      <Notice testId="add-invalid" title="That isn't a valid Solana mint address">
        Mint addresses are 32–44 base58 characters. Search for the token instead.
      </Notice>
    );
  }
  const result = await getWatchlistTokens([address]);
  if (!result.ok) {
    return (
      <div className="flex flex-col items-start gap-3">
        <ErrorCard title="Couldn't load this token" code={result.code} />
        <Link href="/portfolio?add=1" scroll={false} className={buttonClass.secondary}>Back to search</Link>
      </div>
    );
  }
  const token = result.data.tokens[0];
  if (!token) {
    return (
      <Notice testId="add-not-found" title="CoinGecko has no data for this address">
        It may not be a token mint. Search for the token by name or symbol instead.
      </Notice>
    );
  }
  return <AddHoldingPanel token={token} />;
}

function Notice({ title, children, testId }: { title: string; children: React.ReactNode; testId: string }) {
  return (
    <Card data-testid={testId} className="flex flex-col items-start gap-3 p-4 sm:p-5">
      <div>
        <p className="text-sm font-medium text-zinc-100">{title}</p>
        <p className="mt-1 text-sm text-zinc-500">{children}</p>
      </div>
      <Link href="/portfolio?add=1" scroll={false} className={buttonClass.secondary}>Search tokens</Link>
    </Card>
  );
}

export function AddPanelSkeleton() {
  return (
    <Card aria-busy aria-label="Loading token" className="p-4 sm:p-5">
      <div className={`h-5 w-40 ${skeletonClass}`} />
      <div className="mt-4 flex items-center gap-3">
        <div className={`h-9 w-9 rounded-full ${skeletonClass}`} />
        <div className="flex-1 space-y-2">
          <div className={`h-3.5 w-24 ${skeletonClass}`} />
          <div className={`h-3 w-40 ${skeletonClass}`} />
        </div>
      </div>
      <div className={`mt-5 h-11 w-full ${skeletonClass}`} />
    </Card>
  );
}
