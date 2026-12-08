/**
 * Due dates and the statuses that follow from them. Pure, for server and
 * client alike.
 *
 * A due date is a calendar date (`@db.Date`), which Prisma hands over as
 * midnight UTC. So "today" is the UTC date too, and an invoice is overdue
 * from the day after its due date, not from the first second of it.
 */

export type InvoiceStatus = "DRAFT" | "SENT" | "VIEWED" | "PAID" | "OVERDUE" | "VOID";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Midnight UTC of the day `now` falls on. */
export function startOfUtcDay(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

/** Whole days from `today` to `dueDate`: 0 when due today, negative once past. */
export function daysUntilDue(dueDate: Date, today: Date = startOfUtcDay()): number {
  return Math.round((startOfUtcDay(dueDate).getTime() - today.getTime()) / DAY_MS);
}

/** Whole days past the due date, 0 if not past it. */
export function daysOverdue(dueDate: Date, today: Date = startOfUtcDay()): number {
  return Math.max(0, -daysUntilDue(dueDate, today));
}

/**
 * The status to show. A sent or viewed invoice whose due date has passed is
 * overdue even before the nightly job has written OVERDUE to it.
 */
export function effectiveStatus(status: InvoiceStatus, dueDate: Date, today: Date = startOfUtcDay()): InvoiceStatus {
  if ((status === "SENT" || status === "VIEWED") && daysUntilDue(dueDate, today) < 0) {
    return "OVERDUE";
  }
  return status;
}

/** Prisma `where` for invoices that are overdue by `effectiveStatus`. */
export function overdueWhere(today: Date) {
  return {
    OR: [
      { status: "OVERDUE" as const },
      { status: { in: ["SENT" as const, "VIEWED" as const] }, dueDate: { lt: today } },
    ],
  };
}

/** Prisma `where` for invoices whose effective status is `status`. */
export function effectiveStatusWhere(status: InvoiceStatus, today: Date) {
  if (status === "OVERDUE") {
    return overdueWhere(today);
  }
  if (status === "SENT" || status === "VIEWED") {
    return { status, dueDate: { gte: today } };
  }
  return { status };
}

/** Statuses still waiting for payment: sent, not paid and not void. */
export const AWAITING_PAYMENT: InvoiceStatus[] = ["SENT", "VIEWED", "OVERDUE"];

/** A calendar date (a due date) as `Dec 8, 2026`, read in UTC so no timezone shifts it a day. */
export function formatDueDate(date: Date): string {
  return date.toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
}

/** Today plus `days`, as the `YYYY-MM-DD` a date input takes. */
export function dateInputValue(days: number, now: Date = new Date()): string {
  return new Date(startOfUtcDay(now).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/** Seconds as `h:mm:ss`, with hours past 24 kept (`26:03:10`, not `02:03:10`). */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}:${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
