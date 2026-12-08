import "server-only";

import { prisma } from "@/lib/prisma";
import { startOfUtcDay } from "@/lib/invoice-status";

/**
 * Stores OVERDUE on sent and viewed invoices whose due date has passed, and
 * returns how many changed. Run nightly by `/api/cron/overdue` for everyone;
 * pages don't write on read, they show the status `effectiveStatus` gives.
 *
 * Server-only on purpose: it takes a user id, so it must never be reachable
 * as a server action.
 */
export async function markOverdueInvoices(userId?: string, now = new Date()): Promise<number> {
  const { count } = await prisma.invoice.updateMany({
    where: {
      ...(userId ? { userId } : {}),
      dueDate: { lt: startOfUtcDay(now) },
      status: { in: ["SENT", "VIEWED"] },
    },
    data: { status: "OVERDUE" },
  });
  return count;
}
