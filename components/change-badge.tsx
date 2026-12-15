import { formatPercent } from "@/lib/format";

export function ChangeBadge({
  value,
  size = "sm",
}: {
  value: number | null;
  size?: "sm" | "lg";
}) {
  const tone =
    value === null || value === 0
      ? "bg-white/5 text-zinc-400"
      : value > 0
        ? "bg-emerald-500/10 text-emerald-400"
        : "bg-rose-500/10 text-rose-400";
  const arrow = value === null || value === 0 ? "" : value > 0 ? "▲ " : "▼ ";
  const sizing = size === "lg" ? "px-2.5 py-1 text-sm" : "px-2 py-0.5 text-xs";

  return (
    <span
      className={`inline-flex items-center rounded-md font-mono font-medium tabular-nums ${tone} ${sizing}`}
    >
      {arrow}
      {formatPercent(value)}
    </span>
  );
}
