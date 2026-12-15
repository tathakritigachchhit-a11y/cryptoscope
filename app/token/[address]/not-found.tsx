import Link from "next/link";

export default function TokenNotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-zinc-500">404</p>
      <h1 className="text-xl font-semibold text-white">Token not found</h1>
      <p className="text-sm text-zinc-400">
        CoinGecko has no Solana token at this address. Check that the mint address is
        complete and correct, or search for the token by name.
      </p>
      <Link
        href="/"
        className="mt-2 rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-zinc-200 transition hover:bg-white/[0.1]"
      >
        Back to search
      </Link>
    </div>
  );
}
