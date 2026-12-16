import type { HTMLAttributes, ReactNode } from "react";

/**
 * Small shared UI building blocks so every page uses the same surfaces,
 * spacing, radii and type scale. Presentation only: no data logic.
 */

/** Standard surface: hairline border, no shadow. */
export const cardClass = "rounded-xl border border-line bg-surface";

/** Hover/active row background used in tables and lists. */
export const rowHover = "transition-colors hover:bg-white/[0.025]";

/** Table header cell text. */
export const thClass = "text-xs font-medium uppercase tracking-wide text-zinc-500";

/** Pulsing placeholder bar for loading states. */
export const skeletonClass = "animate-pulse rounded-md bg-white/[0.06]";

const buttonBase =
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-50";

export const buttonClass = {
  /** Neutral bordered button (Refresh, Copy, Remove…). */
  secondary: `${buttonBase} h-10 border border-line bg-raised px-3.5 text-zinc-200 hover:border-zinc-600 hover:bg-white/[0.06] hover:text-white`,
  /** Solid brand button, used once per screen at most. */
  primary: `${buttonBase} h-10 bg-accent-strong px-4 text-white hover:bg-[#7d52f7]`,
  /** Text-only button. */
  ghost: `${buttonBase} h-10 px-3 text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100`,
};

export function Card({
  children,
  className = "",
  as: Tag = "div",
  ...rest
}: {
  children?: ReactNode;
  className?: string;
  as?: "div" | "section";
} & HTMLAttributes<HTMLElement>) {
  return (
    <Tag className={`${cardClass} ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

/** Heading row above a card: title + optional description on the left, meta on the right. */
export function SectionHeader({
  title,
  description,
  meta,
  as: Heading = "h2",
}: {
  title: ReactNode;
  description?: ReactNode;
  meta?: ReactNode;
  as?: "h1" | "h2";
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <Heading
          className={
            Heading === "h1"
              ? "text-2xl font-semibold tracking-tight text-white"
              : "text-base font-semibold tracking-tight text-white"
          }
        >
          {title}
        </Heading>
        {description ? (
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-zinc-500">{description}</p>
        ) : null}
      </div>
      {meta ? <div className="flex items-center gap-3 text-xs text-zinc-500">{meta}</div> : null}
    </div>
  );
}

type Tone = "listed" | "unlisted" | "neutral";

const TONES: Record<Tone, string> = {
  listed: "border-emerald-400/20 bg-emerald-400/[0.08] text-emerald-300",
  unlisted: "border-amber-400/25 bg-amber-400/[0.08] text-amber-300",
  neutral: "border-line bg-raised text-zinc-300",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md border px-1.5 py-0.5 text-xs font-medium leading-4 ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

/** "Listed on CoinGecko" / "Unlisted" status. */
export function ListingBadge({ listed, compact = false }: { listed: boolean; compact?: boolean }) {
  return listed ? (
    <Badge tone="listed">{compact ? "Listed" : "Listed on CoinGecko"}</Badge>
  ) : (
    <Badge tone="unlisted">Unlisted</Badge>
  );
}

export function DexTag({ name }: { name: string }) {
  return <Badge>{name}</Badge>;
}

/** Label/value pair used in stat grids and mobile cards. */
export function Stat({
  label,
  value,
  hint,
  size = "md",
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  size?: "sm" | "md";
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-zinc-500">{label}</dt>
      <dd
        className={`mt-1 truncate font-medium tabular-nums text-zinc-100 ${size === "md" ? "text-lg" : "text-sm"}`}
      >
        {value}
      </dd>
      {hint ? <p className="mt-0.5 text-xs text-zinc-500">{hint}</p> : null}
    </div>
  );
}

export function RefreshIcon({ spinning = false }: { spinning?: boolean }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className={`h-4 w-4 ${spinning ? "animate-spin" : ""}`}
      aria-hidden
    >
      <path d="M16.5 10a6.5 6.5 0 1 1-1.9-4.6M16.5 3.5v3.5H13" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function StarIcon({ filled = false, className = "h-4 w-4" }: { filled?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6">
      <path d="m10 2.8 2.2 4.5 5 .7-3.6 3.5.9 4.9L10 14.1l-4.5 2.3.9-4.9L2.8 8l5-.7L10 2.8Z" strokeLinejoin="round" />
    </svg>
  );
}

export function ExternalIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-3.5 w-3.5 text-zinc-500" aria-hidden>
      <path d="M8 4h8v8M16 4 7 13M4 8v8h8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Two side-by-side columns: token comparison. */
export function CompareIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden>
      <rect x="3" y="4" width="5.5" height="12" rx="1.5" />
      <rect x="11.5" y="4" width="5.5" height="12" rx="1.5" />
    </svg>
  );
}

/** Pie-like wedge: portfolio. */
export function PortfolioIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={className} aria-hidden>
      <path d="M10 3.25a6.75 6.75 0 1 0 6.75 6.75H10V3.25Z" strokeLinejoin="round" />
      <path d="M12.5 2.9a6.76 6.76 0 0 1 4.6 4.6h-4.6V2.9Z" strokeLinejoin="round" />
    </svg>
  );
}
