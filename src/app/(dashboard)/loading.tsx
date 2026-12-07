import { Skeleton } from "@/components/ui/skeleton";

/** Shown while a dashboard page's data loads. */
export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-4 pt-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-48" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}
