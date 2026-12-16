import Link from "next/link";
import type { ReactNode } from "react";
import { getCompareTokens, searchSolanaTokens } from "@/lib/coingecko";
import {
  addToCompare,
  COMPARE_MAX,
  COMPARE_MIN,
  compareHref,
  removeFromCompare,
  type CompareSelection,
} from "@/lib/compare";
import type { CompareToken } from "@/lib/compare-data";
import { formatCompactUsd, formatPrice, formatTimeUtc } from "@/lib/format";
import { SEARCH_MIN_LENGTH } from "@/lib/search";
import { coingeckoCoinUrl } from "@/lib/solana";
import { ChangeBadge } from "./change-badge";
import { ErrorCard } from "./error-card";
import { shortAddress, TokenCell } from "./token-cell";
import { CommunityLogoNote, TokenLogo } from "./token-logo";
import {
  Badge,
  buttonClass,
  Card,
  cardClass,
  CompareIcon,
  ListingBadge,
  SectionHeader,
  skeletonClass,
  thClass,
} from "./ui";

/*
 * Token comparison (/compare?tokens=<mint>,<mint>&q=<search>). Everything is
 * rendered on the server from the URL, so the CoinGecko key never reaches the
 * browser and adding or removing a token is an ordinary link. Links that
 * change the selection have prefetch={false}: otherwise every visible "Add"
 * link could start a CoinGecko request for a comparison nobody asked for.
 */

/* ------------------------------------------------------------------ */
/* Heading and selection notices                                       */
/* ------------------------------------------------------------------ */

export function CompareHeader({ selection, query }: { selection: CompareSelection; query: string }) {
  const count = selection.addresses.length;
  return (
    <SectionHeader
      as="h1"
      title={
        <span className="flex items-center gap-3">
          Compare tokens
          <span
            data-testid="compare-count"
            aria-label={`${count} of ${COMPARE_MAX} tokens selected`}
            className="rounded-md border border-line bg-raised px-2 py-0.5 text-sm font-medium tabular-nums text-zinc-300"
          >
            {count}/{COMPARE_MAX}
          </span>
        </span>
      }
      description={`Compare ${COMPARE_MIN}–${COMPARE_MAX} Solana tokens side by side. Tokens are identified by their mint address, so look-alikes with the same name stay separate.`}
      meta={
        count > 0 ? (
          <Link
            href={compareHref([], query)}
            prefetch={false}
            scroll={false}
            data-testid="compare-clear"
            className={buttonClass.secondary}
          >
            Clear comparison
          </Link>
        ) : null
      }
    />
  );
}

/** Explains anything in the URL that was ignored. */
export function SelectionNotices({ selection }: { selection: CompareSelection }) {
  const notes: string[] = [];
  if (selection.invalid) {
    notes.push(
      `${selection.invalid} invalid mint ${selection.invalid === 1 ? "address was" : "addresses were"} ignored. Solana mint addresses are 32–44 base58 characters.`,
    );
  }
  if (selection.duplicates) notes.push("A token was listed more than once; it is compared once.");
  if (selection.overLimit) {
    notes.push(`Only ${COMPARE_MAX} tokens can be compared at once; the extra ${selection.overLimit === 1 ? "token was" : "tokens were"} left out.`);
  }
  if (!notes.length) return null;
  return (
    <div role="status" data-testid="compare-notice" className="rounded-xl border border-amber-400/25 bg-amber-400/[0.05] px-4 py-3 text-sm leading-relaxed text-amber-200/90">
      {notes.map((n) => (
        <p key={n}>{n}</p>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Comparison                                                          */
/* ------------------------------------------------------------------ */

export async function ComparePanel({ addresses, query }: { addresses: string[]; query: string }) {
  if (addresses.length === 0) {
    return (
      <Card data-testid="compare-empty" className="flex flex-col items-center px-6 py-10 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent/15 text-accent-soft">
          <CompareIcon className="h-5 w-5" />
        </span>
        <p className="mt-4 text-base font-medium text-zinc-100">No tokens selected yet</p>
        <p className="mt-1 max-w-sm text-sm leading-relaxed text-zinc-500">
          Search below by name, symbol or mint address and add {COMPARE_MIN} to {COMPARE_MAX} tokens.
        </p>
      </Card>
    );
  }

  // Sorted so the same set in any order shares one cache entry.
  const result = await getCompareTokens([...addresses].sort());
  if (!result.ok) {
    return (
      <div className="flex flex-col gap-4">
        <ErrorCard title="Couldn't load token data" code={result.code} />
        <Card>
          <p className="border-b border-line-soft px-4 py-3 text-sm text-zinc-400 sm:px-5">
            Selected tokens (figures unavailable right now)
          </p>
          <ul className="divide-y divide-line-soft">
            {addresses.map((a) => (
              <li key={a} className="flex items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                <span className="min-w-0 truncate font-mono text-xs text-zinc-400" title={a}>{a}</span>
                <RemoveLink address={a} label={shortAddress(a)} addresses={addresses} query={query} />
              </li>
            ))}
          </ul>
        </Card>
      </div>
    );
  }

  const { missing, marketChangeUnavailable, fetchedAt } = result.data;
  // Columns in the order the tokens were added.
  const tokens = [...result.data.tokens].sort(
    (x, y) => addresses.indexOf(x.address) - addresses.indexOf(y.address),
  );

  return (
    <div className="flex flex-col gap-4">
      {missing.length ? (
        <Card data-testid="compare-missing" className="px-4 py-3 sm:px-5">
          <p className="text-sm text-zinc-300">
            CoinGecko has no data for {missing.length === 1 ? "this address" : "these addresses"}, so{" "}
            {missing.length === 1 ? "it isn't" : "they aren't"} compared:
          </p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {missing.map((a) => (
              <li key={a} className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate font-mono text-xs text-zinc-400" title={a}>{a}</span>
                <RemoveLink address={a} label={shortAddress(a)} addresses={addresses} query={query} />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {tokens.length < COMPARE_MIN ? (
        <>
          {tokens.length ? (
            <Card>
              <ul className="divide-y divide-line-soft">
                {tokens.map((t) => (
                  <li key={t.address} className="px-4 py-3 sm:px-5">
                    <TokenHead token={t} addresses={addresses} query={query} />
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          <p data-testid="compare-need-more" className={`${cardClass} px-4 py-3 text-sm text-zinc-400 sm:px-5`}>
            Add {COMPARE_MIN - tokens.length === 1 ? "one more token" : `${COMPARE_MIN - tokens.length} tokens`} to see the comparison.
          </p>
        </>
      ) : (
        <CompareTable tokens={tokens} addresses={addresses} query={query} />
      )}

      {tokens.length ? (
        <div className="flex flex-col gap-2 text-xs leading-relaxed text-zinc-500">
          {tokens.some((t) => t.logo?.source === "community") ? <CommunityLogoNote /> : null}
          {tokens.some((t) => !t.coingeckoId) ? (
            <p>
              Unlisted tokens aren&apos;t listed on CoinGecko and may be look-alikes of well-known tokens.
              Check the mint address before relying on any figure.
            </p>
          ) : null}
          {marketChangeUnavailable ? (
            <p>CoinGecko&apos;s 24h market change couldn&apos;t be loaded just now; it is retried shortly.</p>
          ) : null}
          <p>
            Price, volume, liquidity, market cap and FDV are CoinGecko&apos;s on-chain figures (the same
            as each token&apos;s page). 24h change: CoinGecko market data for listed tokens; for unlisted
            tokens, their top pool when the token is its base token. &ldquo;—&rdquo; means CoinGecko
            doesn&apos;t report the figure. Fetched {formatTimeUtc(fetchedAt)}.
          </p>
        </div>
      ) : null}
    </div>
  );
}

type Metric = { key: string; label: string; render: (t: CompareToken) => ReactNode };

const METRICS: Metric[] = [
  { key: "price", label: "Price", render: (t) => <Figure>{formatPrice(t.priceUsd)}</Figure> },
  { key: "change", label: "24h change", render: (t) => <ChangeCell token={t} /> },
  { key: "volume", label: "24h volume", render: (t) => <Figure>{formatCompactUsd(t.volume24hUsd)}</Figure> },
  { key: "liquidity", label: "Liquidity", render: (t) => <Figure>{formatCompactUsd(t.liquidityUsd)}</Figure> },
  { key: "mcap", label: "Market cap", render: (t) => <Figure>{formatCompactUsd(t.marketCapUsd)}</Figure> },
  { key: "fdv", label: "FDV", render: (t) => <Figure>{formatCompactUsd(t.fdvUsd)}</Figure> },
  { key: "listing", label: "CoinGecko listing", render: (t) => <ListingCell token={t} /> },
];

function CompareTable({
  tokens,
  addresses,
  query,
}: {
  tokens: CompareToken[];
  addresses: string[];
  query: string;
}) {
  return (
    <section aria-label="Token comparison" data-testid="compare-table">
      {/* Desktop: tokens side by side, one row per metric. */}
      <Card className="hidden overflow-hidden lg:block">
        <table className="w-full table-fixed text-sm">
          <colgroup>
            <col className="w-40 xl:w-44" />
            {tokens.map((t) => (
              <col key={t.address} />
            ))}
          </colgroup>
          <thead>
            <tr className="border-b border-line-soft">
              <th scope="col" className={`py-3 pl-5 pr-3 text-left align-bottom ${thClass}`}>
                <span className="sr-only">Metric</span>
              </th>
              {tokens.map((t) => (
                <th key={t.address} scope="col" data-testid="compare-column" data-address={t.address} className="px-4 py-4 text-left align-top font-normal">
                  <TokenHead token={t} addresses={addresses} query={query} stacked />
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line-soft">
            {METRICS.map((m) => (
              <tr key={m.key} data-metric={m.key}>
                <th scope="row" className="py-3.5 pl-5 pr-3 text-left text-sm font-normal text-zinc-500">
                  {m.label}
                </th>
                {tokens.map((t) => (
                  <td key={t.address} className="px-4 py-3.5 align-middle">
                    {m.render(t)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Phones and tablets: the selected tokens, then one card per metric listing every token. */}
      <div className="flex flex-col gap-3 lg:hidden">
        <Card>
          <ul className="divide-y divide-line-soft">
            {tokens.map((t) => (
              <li key={t.address} data-testid="compare-token" className="px-4 py-3">
                <TokenHead token={t} addresses={addresses} query={query} />
              </li>
            ))}
          </ul>
        </Card>
        {METRICS.map((m) => (
          <Card key={m.key} data-metric-card={m.key} className="px-4 py-3">
            <p className={thClass}>{m.label}</p>
            <dl className="mt-2 flex flex-col gap-2">
              {tokens.map((t) => (
                <div key={t.address} className="flex min-h-7 items-center justify-between gap-3">
                  <dt className="flex min-w-0 items-center gap-2 text-sm text-zinc-300">
                    <TokenLogo logo={t.logo} symbol={t.symbol} size="sm" />
                    <span className="truncate">{t.symbol}</span>
                    <span className="shrink-0 font-mono text-xs text-zinc-500">{t.address.slice(0, 4)}</span>
                  </dt>
                  <dd className="shrink-0 text-right">{m.render(t)}</dd>
                </div>
              ))}
            </dl>
          </Card>
        ))}
      </div>
    </section>
  );
}

/** Logo, symbol (linking to the token page), listing badge, name, mint and Remove. */
function TokenHead({
  token,
  addresses,
  query,
  stacked = false,
}: {
  token: CompareToken;
  addresses: string[];
  query: string;
  stacked?: boolean;
}) {
  const listed = Boolean(token.coingeckoId);
  return (
    <div className={`flex min-w-0 gap-3 ${stacked ? "flex-col" : "items-center"}`}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <TokenLogo logo={token.logo} symbol={token.symbol} size="md" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link
              href={`/token/${token.address}`}
              className="truncate font-medium text-zinc-100 hover:text-white hover:underline hover:decoration-zinc-600 hover:underline-offset-4"
            >
              {token.symbol}
            </Link>
            <ListingBadge listed={listed} compact />
          </div>
          <p className="mt-0.5 truncate text-xs text-zinc-500">
            {token.name} ·{" "}
            <span className="font-mono" title={token.address} data-testid="compare-mint">
              {shortAddress(token.address)}
            </span>
          </p>
        </div>
      </div>
      <div className={stacked ? "" : "shrink-0"}>
        <RemoveLink address={token.address} label={token.symbol} addresses={addresses} query={query} />
      </div>
    </div>
  );
}

function RemoveLink({
  address,
  label,
  addresses,
  query,
}: {
  address: string;
  label: string;
  addresses: string[];
  query: string;
}) {
  return (
    <Link
      href={compareHref(removeFromCompare(addresses, address), query)}
      prefetch={false}
      scroll={false}
      aria-label={`Remove ${label} from comparison`}
      data-testid="compare-remove"
      className={`${buttonClass.secondary} h-9 px-3 text-zinc-400`}
    >
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5" aria-hidden>
        <path d="m6 6 8 8M14 6l-8 8" strokeLinecap="round" />
      </svg>
      Remove
    </Link>
  );
}

function Figure({ children }: { children: ReactNode }) {
  return <span className="font-medium tabular-nums text-zinc-100">{children}</span>;
}

function ChangeCell({ token }: { token: CompareToken }) {
  const change = token.change24h;
  const title =
    change?.source === "market"
      ? "CoinGecko 24h market change"
      : change?.source === "pool"
        ? `24h change of the top pool${change.poolName ? ` (${change.poolName})` : ""}`
        : "24h change not available for this token";
  return (
    <span title={title} data-change-source={change?.source ?? "none"} className="inline-flex items-center gap-1.5">
      <ChangeBadge value={change?.value ?? null} />
      {change?.source === "pool" ? <span className="text-xs text-zinc-500">top pool</span> : null}
    </span>
  );
}

function ListingCell({ token }: { token: CompareToken }) {
  if (!token.coingeckoId) return <Badge tone="unlisted">Not listed</Badge>;
  return (
    <a
      href={coingeckoCoinUrl(token.coingeckoId)}
      target="_blank"
      rel="noopener noreferrer"
      className="-my-2 inline-block py-2"
      title="Open on CoinGecko"
    >
      <Badge tone="listed">Listed</Badge>
    </a>
  );
}

/* ------------------------------------------------------------------ */
/* Adding tokens                                                       */
/* ------------------------------------------------------------------ */

/**
 * Search results with an Add button each. Uses the dashboard's cached search,
 * so the same query costs no extra CoinGecko request.
 */
export async function CompareSearchResults({ query, addresses }: { query: string; addresses: string[] }) {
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
        {results.map((t) => {
          const { outcome, addresses: next } = addToCompare(addresses, t.address);
          return (
            <li key={t.address} data-testid="compare-result" className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
              <div className="min-w-0 flex-1">
                <TokenCell token={t} />
              </div>
              {outcome === "added" ? (
                <Link
                  href={compareHref(next, query)}
                  prefetch={false}
                  scroll={false}
                  aria-label={`Add ${t.symbol} (${shortAddress(t.address)}) to comparison`}
                  data-testid="compare-add"
                  className={`${buttonClass.secondary} border-accent/40 text-white hover:border-accent/70`}
                >
                  <span aria-hidden className="text-base leading-none text-accent-soft">+</span>
                  Add
                </Link>
              ) : (
                <span
                  data-testid="compare-add-disabled"
                  className="inline-flex h-10 shrink-0 items-center px-2 text-sm text-zinc-500"
                >
                  {outcome === "duplicate" ? "Added" : "Full"}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <p className="border-t border-line-soft px-4 py-2.5 text-xs leading-relaxed text-zinc-500 sm:px-5">
        Results include unlisted tokens, which may be look-alikes. Each token is added by its mint address.
      </p>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Loading states                                                      */
/* ------------------------------------------------------------------ */

export function ComparePanelSkeleton({ count }: { count: number }) {
  return (
    <Card aria-busy aria-label="Loading comparison" className="p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row">
        {Array.from({ length: Math.max(count, 1) }, (_, i) => (
          <div key={i} className="flex flex-1 items-center gap-3">
            <div className={`h-9 w-9 rounded-full ${skeletonClass}`} />
            <div className="flex-1 space-y-2">
              <div className={`h-3.5 w-20 ${skeletonClass}`} />
              <div className={`h-3 w-28 ${skeletonClass}`} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 space-y-3">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className={`h-4 w-full ${skeletonClass}`} />
        ))}
      </div>
    </Card>
  );
}

export function CompareResultsSkeleton({ query }: { query: string }) {
  return (
    <Card aria-busy aria-label={`Searching for ${query}`} className="divide-y divide-line-soft">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3 sm:px-5">
          <div className={`h-9 w-9 rounded-full ${skeletonClass}`} />
          <div className="flex-1 space-y-2">
            <div className={`h-3.5 w-24 ${skeletonClass}`} />
            <div className={`h-3 w-40 ${skeletonClass}`} />
          </div>
          <div className={`h-10 w-16 rounded-lg ${skeletonClass}`} />
        </div>
      ))}
    </Card>
  );
}
