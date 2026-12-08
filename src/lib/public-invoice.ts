import "server-only";

import { prisma } from "@/lib/prisma";

/**
 * Server-only helpers for the public invoice page (`/invoice/[token]`).
 *
 * These used to live in a `"use server"` file, which made every export a
 * public endpoint that any browser could call. Here they can only be
 * imported by server code.
 */

/** Statuses a client may see through the public link. Drafts are not sent yet. */
const PUBLIC_STATUSES = ["SENT", "VIEWED", "PAID", "OVERDUE", "VOID"] as const;

/** The invoice behind a public token, or null if there is none or it is still a draft. */
export async function getInvoiceByToken(token: string) {
  if (!token) {
    return null;
  }

  return prisma.invoice.findFirst({
    where: { publicToken: token, status: { in: [...PUBLIC_STATUSES] } },
    include: {
      client: true,
      items: true,
      user: {
        select: {
          businessName: true,
          businessAddress: true,
          logoUrl: true,
          // Not email: that's the owner's sign-in address, not a contact they chose to publish.
          name: true,
        },
      },
    },
  });
}

/** Marks a SENT invoice as VIEWED the first time its public page is opened. */
export async function markInvoiceAsViewed(token: string) {
  if (!token) {
    return;
  }

  // One conditional update: no read-then-write race between two first views.
  await prisma.invoice.updateMany({
    where: { publicToken: token, status: "SENT", viewedAt: null },
    data: { status: "VIEWED", viewedAt: new Date() },
  });
}
