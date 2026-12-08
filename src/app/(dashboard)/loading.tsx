import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a list screen's data loads: the title, a figure row and the table's rows. The dashboard has its own. */
export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading">
      <div className="flex items-center justify-between">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-9 w-32" />
      </div>
      <Skeleton className="h-24 rounded-card" />
      <div className="flex flex-col gap-px overflow-hidden rounded-card border">
        <Skeleton className="h-10 rounded-none" />
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-12 rounded-none opacity-70" />
        ))}
      </div>
    </div>
  );
}
