"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { getUserSettings } from "@/lib/settings";
import { sumByCurrency } from "@/lib/analytics";

/**
 * The dashboard's figures. Sums run in the database and the queries run in
 * parallel; nothing is written on the way.
 */
export async function getDashboardStats() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const settings = await getUserSettings(userId);

  const [totalClients, activeProjects, tracked, income, recentTimeEntries, recentInvoices] = await Promise.all([
    prisma.client.count({ where: { userId } }),
    prisma.project.count({ where: { client: { userId }, status: "ACTIVE" } }),
    // Finished entries only: a running timer has no duration yet.
    prisma.timeEntry.aggregate({
      where: { project: { client: { userId } }, endTime: { not: null } },
      _sum: { duration: true },
    }),
    sumByCurrency({ userId, status: "PAID" }, settings.currency),
    prisma.timeEntry.findMany({
      where: { project: { client: { userId } } },
      orderBy: { startTime: "desc" },
      take: 5,
      include: { project: { include: { client: true } } },
    }),
    prisma.invoice.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { client: true },
    }),
  ]);

  return {
    currency: settings.currency,
    totalClients,
    activeProjects,
    trackedSeconds: tracked._sum.duration ?? 0,
    income,
    recentTimeEntries,
    recentInvoices,
  };
}
