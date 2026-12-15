"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { buttonClass, RefreshIcon } from "./ui";

/** Re-renders the page with fresh server data. Icon-only on small screens. */
export function RefreshButton() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      onClick={() => startTransition(() => router.refresh())}
      disabled={isPending}
      className={`${buttonClass.secondary} max-sm:w-10 max-sm:px-0 disabled:cursor-wait`}
    >
      <RefreshIcon spinning={isPending} />
      <span className="max-sm:sr-only">{isPending ? "Refreshing…" : "Refresh"}</span>
    </button>
  );
}
