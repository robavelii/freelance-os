import { cn } from "@/lib/utils"

const LABELS: Record<string, string> = {
  DRAFT: "Draft",
  SENT: "Sent",
  VIEWED: "Viewed",
  PAID: "Paid",
  OVERDUE: "Overdue",
  VOID: "Void",
}

/**
 * An invoice status as a word with a colour, never the colour alone. Coral
 * ink is kept for the one settled state, paid; overdue takes the error colour.
 */
const TONES: Record<string, string> = {
  PAID: "border-paid text-paid",
  OVERDUE: "border-transparent bg-destructive text-destructive-foreground",
  DRAFT: "border-border text-muted-foreground",
  VOID: "border-border text-muted-foreground line-through",
}

export function InvoiceStatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-[var(--radius-input)] border px-2 text-xs font-medium",
        TONES[status] ?? "border-ink-3 text-foreground",
        className
      )}
    >
      {LABELS[status] ?? status}
    </span>
  )
}
