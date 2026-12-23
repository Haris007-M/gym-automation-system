import { cn } from "@/lib/utils";

/** Grey pulsing block shown while data or code loads (keeps the layout from jumping). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-card bg-fg/10", className)} />;
}

export function StatSkeletons({ count = 5 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3" role="status" aria-label="Loading numbers">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-[7.5rem] sm:h-[5.5rem]" />
      ))}
    </div>
  );
}

export function ChartSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn("h-[22.5rem]", className)} />;
}

/** Whole-page placeholder used by every dashboard area's loading.tsx. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Loading page" className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-9 w-64 rounded-xl" />
        <Skeleton className="h-4 w-80 max-w-full rounded-lg" />
      </div>
      <StatSkeletons />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
    </div>
  );
}
