import { cn } from "@/lib/utils"

const COLUMNS: Record<number, string> = { 1: "lg:grid-cols-1", 2: "lg:grid-cols-2", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4" }

export type Figure = { label: string; value: React.ReactNode; note?: string; className?: string }

/**
 * A row of figures, each with its label: one ruled card, the figures in tabular
 * mono. Stacked until the large breakpoint, then side by side.
 */
export function Figures({ items }: { items: Figure[] }) {
  return (
    <dl
      className={cn(
        "grid divide-y overflow-hidden rounded-card border bg-card shadow-[var(--shadow-card)] lg:divide-x lg:divide-y-0",
        COLUMNS[items.length] ?? "lg:grid-cols-3"
      )}
    >
      {items.map((f) => (
        <div key={f.label} className="flex min-w-0 flex-col gap-1 p-5">
          <dt className="text-sm font-medium text-muted-foreground">{f.label}</dt>
          <dd className={cn("fig text-2xl text-foreground", f.className)}>{f.value}</dd>
          {f.note && <dd className="text-xs text-muted-foreground">{f.note}</dd>}
        </div>
      ))}
    </dl>
  )
}
