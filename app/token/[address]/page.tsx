import type { Metadata } from "next";
import { Suspense } from "react";
import { RefreshButton } from "@/components/refresh-button";
import { DashboardLink, SiteShell } from "@/components/site-chrome";
import { TokenDetailsSkeleton, TokenDetailsView } from "@/components/token-details";

export const metadata: Metadata = {
  title: "Token details — CryptoScope",
  description: "Solana token price, liquidity and pools from the CoinGecko API.",
};

export default function TokenPage({ params }: PageProps<"/token/[address]">) {
  return (
    <TokenPageShell>
      {/* The address is request-time data, so it is read inside Suspense. */}
      <Suspense fallback={<TokenDetailsSkeleton />}>
        {params.then(({ address }) => (
          <TokenDetailsView address={address} />
        ))}
      </Suspense>
    </TokenPageShell>
  );
}

function TokenPageShell({ children }: { children: React.ReactNode }) {
  return (
    <SiteShell actions={<RefreshButton />}>
      <DashboardLink />
      {children}
    </SiteShell>
  );
}
