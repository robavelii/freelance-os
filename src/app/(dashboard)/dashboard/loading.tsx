import { Skeleton } from "@/components/ui/skeleton";

/** The dashboard's shape while its figures load: the figure row, the chart beside what is owed, two lists. */
export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading the dashboard">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-64" />
      </div>
      <Skeleton className="h-[7.5rem] rounded-card" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-[22rem] rounded-card lg:col-span-2" />
        <div className="flex flex-col gap-6">
          <Skeleton className="h-40 rounded-card" />
          <Skeleton className="h-40 rounded-card" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-56 rounded-card" />
        <Skeleton className="h-56 rounded-card" />
      </div>
    </div>
  );
}
