import { PoolsHeader } from "./trending-pools";

const bar = "animate-pulse rounded-md bg-white/[0.06]";

export function SolPriceSkeleton() {
  return (
    <div
      aria-busy
      aria-label="Loading SOL price"
      className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-5 sm:p-6"
    >
      <div className="flex items-center gap-2.5">
        <div className={`h-8 w-8 rounded-full ${bar}`} />
        <div className="space-y-1.5">
          <div className={`h-3 w-16 ${bar}`} />
          <div className={`h-2.5 w-12 ${bar}`} />
        </div>
      </div>
      <div className={`mt-5 h-11 w-56 ${bar}`} />
      <div className={`mt-6 h-3 w-64 ${bar}`} />
    </div>
  );
}

export function TrendingPoolsSkeleton() {
  return (
    <div
      aria-busy
      aria-label="Loading trending pools"
      className="rounded-2xl border border-white/[0.07] bg-white/[0.025]"
    >
      <PoolsHeader />
      <div className="divide-y divide-white/[0.04] border-t border-white/[0.06]">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4">
            <div className={`h-8 w-8 rounded-full ${bar}`} />
            <div className={`h-3 w-32 ${bar}`} />
            <div className={`ml-auto h-3 w-20 ${bar}`} />
            <div className={`hidden h-3 w-16 sm:block ${bar}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
