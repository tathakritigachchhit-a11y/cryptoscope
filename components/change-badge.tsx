import { formatPercent } from "@/lib/format";

/** 24h change pill. `null` (not reported) shows "—" in neutral grey. */
export function ChangeBadge({
  value,
  size = "sm",
}: {
  value: number | null;
  size?: "sm" | "lg";
}) {
  const direction = value === null || value === 0 ? "flat" : value > 0 ? "up" : "down";
  const tone =
    direction === "up"
      ? "bg-up/10 text-up"
      : direction === "down"
        ? "bg-down/10 text-down"
        : "bg-white/[0.05] text-zinc-400";
  const sizing = size === "lg" ? "h-8 gap-1.5 px-2.5 text-sm" : "h-6 gap-1 px-1.5 text-xs";

  return (
    <span className={`inline-flex items-center rounded-md font-medium tabular-nums ${tone} ${sizing}`}>
      {direction !== "flat" ? (
        <svg
          viewBox="0 0 12 12"
          className={`${size === "lg" ? "h-3 w-3" : "h-2.5 w-2.5"} ${direction === "down" ? "rotate-180" : ""}`}
          fill="currentColor"
          aria-hidden
        >
          <path d="M6 2.5 10.5 9h-9L6 2.5Z" />
        </svg>
      ) : null}
      {formatPercent(value)}
    </span>
  );
}
