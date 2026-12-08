import { getProjects } from "@/actions/projects";
import { getRunningTimer, getTimeEntries } from "@/actions/time-entries";
import { Timer } from "@/components/timer";
import { TimeEntryDialog } from "@/components/time-entry-dialog";
import { TimeEntryCard } from "@/components/time-entry-card";
import { format, isToday, isYesterday, startOfDay } from "date-fns";
import { formatDuration } from "@/lib/invoice-status";
import { Pagination } from "@/components/pagination";
import { PageHeader } from "@/components/page-header";
import { pageCount, parsePage } from "@/lib/pagination";

type TimeEntryWithProject = Awaited<ReturnType<typeof getTimeEntries>>["entries"][number];

interface GroupedEntries {
  date: Date;
  dateLabel: string;
  entries: TimeEntryWithProject[];
  totalDuration: number;
}

function groupEntriesByDate(entries: TimeEntryWithProject[]): GroupedEntries[] {
  const groups = new Map<string, GroupedEntries>();

  for (const entry of entries) {
    const dateKey = format(entry.startTime, "yyyy-MM-dd");
    const date = startOfDay(entry.startTime);

    if (!groups.has(dateKey)) {
      let dateLabel: string;
      if (isToday(date)) {
        dateLabel = "Today";
      } else if (isYesterday(date)) {
        dateLabel = "Yesterday";
      } else {
        dateLabel = format(date, "EEEE, MMMM d, yyyy");
      }

      groups.set(dateKey, {
        date,
        dateLabel,
        entries: [],
        totalDuration: 0,
      });
    }

    const group = groups.get(dateKey)!;
    group.entries.push(entry);
    group.totalDuration += entry.duration || 0;
  }

  // Sort groups by date descending (most recent first)
  return Array.from(groups.values()).sort((a, b) => b.date.getTime() - a.date.getTime());
}



export default async function TimerPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = parsePage((await searchParams).page);
  const [projects, { entries: timeEntries, total }, running] = await Promise.all([
    getProjects(),
    getTimeEntries(page),
    getRunningTimer(),
  ]);
  const groupedEntries = groupEntriesByDate(timeEntries);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Time Tracking">
        <TimeEntryDialog projects={projects} />
      </PageHeader>

      <Timer
        projects={projects}
        running={running}
        // A server component renders once per request, so reading the clock here is safe.
        // eslint-disable-next-line react-hooks/purity
        serverNow={Date.now()}
      />

      <div className="flex flex-col gap-6">
        <h2 className="text-xl">Time Entries</h2>

        {groupedEntries.length === 0 ? (
          <p className="rounded-card border bg-card py-12 text-center text-sm text-muted-foreground">
            No time entries yet. Start the timer above!
          </p>
        ) : (
          groupedEntries.map((group) => (
            <section key={group.dateLabel} className="flex flex-col gap-2" aria-label={group.dateLabel}>
              <div className="flex items-baseline justify-between gap-4 px-1">
                <h3 className="text-sm font-medium tracking-normal text-muted-foreground">{group.dateLabel}</h3>
                <span className="text-sm text-muted-foreground">
                  Total: <span className="fig text-foreground">{formatDuration(group.totalDuration)}</span>
                </span>
              </div>
              <ul className="rounded-card border bg-card shadow-[var(--shadow-card)]">
                {group.entries.map((entry) => (
                  <TimeEntryCard key={entry.id} entry={entry} projects={projects} />
                ))}
              </ul>
            </section>
          ))
        )}
        <Pagination page={page} pageCount={pageCount(total, 50)} path="/timer" />
      </div>
    </div>
  );
}
