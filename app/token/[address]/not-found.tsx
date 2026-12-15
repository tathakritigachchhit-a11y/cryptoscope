import Link from "next/link";
import { buttonClass } from "@/components/ui";

export default function TokenNotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-3 px-2 text-center">
      <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">404</p>
      <h1 className="text-xl font-semibold tracking-tight text-white">Token not found</h1>
      <p className="text-sm leading-relaxed text-zinc-400">
        CoinGecko has no Solana token at this address. Check that the mint address is
        complete and correct, or search for the token by name.
      </p>
      <Link href="/" className={`${buttonClass.secondary} mt-3`}>
        Back to search
      </Link>
    </div>
  );
}
