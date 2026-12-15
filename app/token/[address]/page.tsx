import type { Metadata } from "next";
import { Suspense } from "react";
import { RefreshButton } from "@/components/refresh-button";
import { DashboardLink, SiteFooter, SiteHeader } from "@/components/site-chrome";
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
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-6 sm:px-6 sm:py-10">
      <SiteHeader
        actions={
          <>
            <DashboardLink />
            <RefreshButton />
          </>
        }
      />

      <main className="mt-8">{children}</main>

      <SiteFooter />
    </div>
  );
}
