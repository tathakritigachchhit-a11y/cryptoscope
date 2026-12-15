"use client";

import { buttonClass } from "@/components/ui";

export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h2 className="text-lg font-semibold tracking-tight text-white">Something went wrong</h2>
      <p className="text-sm leading-relaxed text-zinc-400">
        CryptoScope couldn&apos;t render this page. No placeholder data is shown.
      </p>
      <button type="button" onClick={() => retry()} className={`${buttonClass.secondary} mt-3`}>
        Try again
      </button>
    </div>
  );
}
