export function ErrorCard({ title, message }: { title: string; message: string }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-500/20 bg-rose-500/[0.04] p-5"
    >
      <p className="text-sm font-medium text-rose-300">{title}</p>
      <p className="mt-1 text-sm text-zinc-400">{message}</p>
      <p className="mt-3 text-xs text-zinc-500">
        No data is shown rather than placeholder values. Use Refresh to try again.
      </p>
    </div>
  );
}

export function errorMessage(error: unknown): string {
  return error instanceof Error && error.name === "CoinGeckoError"
    ? error.message
    : "Something went wrong while loading CoinGecko data.";
}
