import "server-only";

import { prisma } from "@/lib/prisma";

/**
 * Marks the user's SENT and VIEWED invoices whose due date has passed as
 * OVERDUE, and returns how many changed.
 *
 * Server-only on purpose: it takes a user id, so it must never be reachable
 * as a server action. Callers pass the id from `auth()`.
 */
export async function markOverdueInvoices(userId: string): Promise<number> {
  const { count } = await prisma.invoice.updateMany({
    where: {
      userId,
      dueDate: { lt: new Date() },
      status: { in: ["SENT", "VIEWED"] },
    },
    data: { status: "OVERDUE" },
  });
  return count;
}
