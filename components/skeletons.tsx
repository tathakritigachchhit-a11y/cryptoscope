import { PoolsHeader } from "./trending-pools";
import { Card, skeletonClass as bar } from "./ui";

export function SolPriceSkeleton() {
  return (
    <Card aria-busy aria-label="Loading SOL price" className="p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <div className={`h-10 w-10 rounded-full ${bar}`} />
        <div className="space-y-2">
          <div className={`h-3.5 w-20 ${bar}`} />
          <div className={`h-3 w-16 ${bar}`} />
        </div>
      </div>
      <div className={`mt-5 h-11 w-52 ${bar}`} />
      <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line-soft pt-5 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-2">
            <div className={`h-3 w-20 ${bar}`} />
            <div className={`h-5 w-24 ${bar}`} />
          </div>
        ))}
      </div>
    </Card>
  );
}

export function TrendingPoolsSkeleton() {
  return (
    <section aria-busy aria-label="Loading trending pools">
      <PoolsHeader />
      <Card className="divide-y divide-line-soft">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-4 sm:px-5">
            <div className={`h-9 w-9 rounded-full ${bar}`} />
            <div className="space-y-2">
              <div className={`h-3.5 w-28 ${bar}`} />
              <div className={`h-3 w-16 ${bar}`} />
            </div>
            <div className={`ml-auto h-3.5 w-20 ${bar}`} />
            <div className={`hidden h-3.5 w-16 sm:block ${bar}`} />
          </div>
        ))}
      </Card>
    </section>
  );
}
