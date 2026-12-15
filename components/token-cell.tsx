import Link from "next/link";
import type { TokenLogoImage } from "@/lib/logos";
import { TokenLogo } from "./token-logo";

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
  const listed = Boolean(token.coingeckoId);
  return (
    <Link
      href={`/token/${token.address}`}
      aria-label={`View ${token.symbol} (${token.name}) details`}
      className="group flex min-w-0 items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-violet-500/40"
    >
      <TokenLogo logo={token.logo} symbol={token.symbol} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium text-zinc-100 group-hover:text-white group-hover:underline group-hover:decoration-white/30 group-hover:underline-offset-4">
            {token.symbol}
          </span>
          {listed ? (
            <span className="rounded border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-px text-[10px] font-medium text-emerald-300">
              Listed on CoinGecko
            </span>
          ) : (
            <span className="rounded border border-amber-500/20 bg-amber-500/10 px-1.5 py-px text-[10px] font-medium text-amber-300">
              Unlisted
            </span>
          )}
        </div>
        <p className="max-w-[220px] truncate text-xs text-zinc-500">
          {token.name} · <span className="font-mono" title={token.address}>{shortAddress(token.address)}</span>
        </p>
      </div>
    </Link>
  );
}
