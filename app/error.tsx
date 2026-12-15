"use client";

export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h2 className="text-lg font-semibold text-white">Something went wrong</h2>
      <p className="text-sm text-zinc-400">
        CryptoScope couldn&apos;t render this page. No placeholder data is shown.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="rounded-lg border border-white/10 bg-white/[0.05] px-4 py-2 text-sm text-zinc-200 hover:bg-white/[0.1]"
      >
        Try again
      </button>
    </div>
  );
}
