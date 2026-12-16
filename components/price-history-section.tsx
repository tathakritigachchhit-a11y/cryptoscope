import { getPriceHistory, type TokenDetails } from "@/lib/coingecko";
import { DEFAULT_PRICE_RANGE, isCoinGeckoId } from "@/lib/price-history";
import { ChartSkeleton, PriceChart } from "./price-chart";
import { Card, SectionHeader } from "./ui";

/**
 * Price history card on the token page. The first range is fetched here on
 * the server (cached ~5 minutes) so the chart shows without a second round
 * trip. Unlisted tokens have no CoinGecko history, so no request is made.
 */
export async function PriceHistorySection({ token }: { token: TokenDetails }) {
  if (!isCoinGeckoId(token.coingeckoId)) {
    return (
      <PriceHistoryCard description="USD price history from CoinGecko market data.">
        <div
          data-testid="chart-unavailable"
          className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line px-6 py-10 text-center"
        >
          <p className="text-sm font-medium text-zinc-200">Price history isn&apos;t available for this token</p>
          <p className="mt-1 max-w-md text-sm leading-relaxed text-zinc-500">
            CoinGecko only provides historical prices for tokens listed on CoinGecko, and this token
            isn&apos;t listed. Current figures above come from its on-chain pools.
          </p>
        </div>
      </PriceHistoryCard>
    );
  }

  const result = await getPriceHistory(token.coingeckoId, DEFAULT_PRICE_RANGE);
  return (
    <PriceHistoryCard>
      <PriceChart
        address={token.address}
        symbol={token.symbol}
        initial={{ range: DEFAULT_PRICE_RANGE, result }}
      />
    </PriceHistoryCard>
  );
}

function PriceHistoryCard({
  children,
  description = "USD price from CoinGecko market data. Hover or tap the chart to read a point.",
}: {
  children: React.ReactNode;
  description?: string;
}) {
  return (
    <section aria-label="Price history">
      <SectionHeader
        title="Price history"
        description={description}
      />
      <Card className="p-4 sm:p-5">{children}</Card>
    </section>
  );
}

export function PriceHistorySkeleton() {
  return (
    <section aria-label="Loading price history">
      <SectionHeader title="Price history" />
      <Card className="p-4 sm:p-5">
        <div className="h-11 w-56 rounded-lg border border-line" />
        <ChartSkeleton />
      </Card>
    </section>
  );
}
