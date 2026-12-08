"use client"

import { EditTimeEntryDialog } from "@/components/edit-time-entry-dialog"
import { format } from "date-fns"

interface TimeEntry {
  id: string
  projectId: string
  description: string | null
  startTime: Date
  endTime: Date | null
  duration: number | null
  project: {
    name: string
    client: {
      name: string
    }
  }
}

interface TimeEntryCardProps {
  entry: TimeEntry
  projects: { id: string; name: string; client: { name: string } }[]
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`
}

/** One finished entry, as a ruled row in its day's list. */
export function TimeEntryCard({ entry, projects }: TimeEntryCardProps) {
  return (
    <li className="flex items-center justify-between gap-4 border-b px-4 py-3 last:border-0">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate font-medium">{entry.description || "No description"}</span>
        <span className="truncate text-sm text-muted-foreground">
          {entry.project.name} · {entry.project.client.name}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div className="flex flex-col items-end gap-0.5">
          <span className="fig">{entry.duration ? formatDuration(entry.duration) : "00:00:00"}</span>
          <span className="fig text-xs text-muted-foreground">
            {format(entry.startTime, "h:mm a")} - {entry.endTime ? format(entry.endTime, "h:mm a") : "Now"}
          </span>
        </div>
        <EditTimeEntryDialog entry={entry} projects={projects} />
      </div>
    </li>
  )
}
