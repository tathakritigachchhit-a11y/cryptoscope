import Link from "next/link";
import type { TokenLogoImage } from "@/lib/logos";
import { TokenLogo } from "./token-logo";
import { ListingBadge } from "./ui";

/** The fields TokenCell needs; search results and watchlist rows both have them. */
export type TokenCellData = {
  address: string;
  symbol: string;
  name: string;
  coingeckoId: string | null;
  logo: TokenLogoImage | null;
};

export const shortAddress = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

/** Logo, symbol, listing badge, name and short address, linking to the token page. */
export function TokenCell({ token }: { token: TokenCellData }) {
  return (
    <Link
      href={`/token/${token.address}`}
      aria-label={`View ${token.symbol} (${token.name}) details`}
      className="group flex min-w-0 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
    >
      <TokenLogo logo={token.logo} symbol={token.symbol} size="md" />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate font-medium text-zinc-100 group-hover:text-white">
            {token.symbol}
          </span>
          <ListingBadge listed={Boolean(token.coingeckoId)} />
        </div>
        <p className="mt-0.5 max-w-[240px] truncate text-xs text-zinc-500">
          {token.name} · <span className="font-mono" title={token.address}>{shortAddress(token.address)}</span>
        </p>
      </div>
    </Link>
  );
}
