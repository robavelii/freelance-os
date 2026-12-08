import "server-only";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@/lib/prisma/generated/client";
import type { CurrencyTotal } from "@/lib/money";
import { sortTotals } from "@/lib/money";
import {
  AWAITING_PAYMENT,
  daysOverdue,
  daysUntilDue,
  overdueWhere,
  startOfUtcDay,
  type InvoiceStatus,
} from "@/lib/invoice-status";

export interface MonthlyIncome {
  /** `YYYY-MM`, UTC. */
  month: string;
  amount: number;
}

/** Twelve months of paid income in one currency. */
export interface IncomeSeries {
  currency: string;
  months: MonthlyIncome[];
  total: string;
}

/** What the dashboard lists need of an invoice: plain values, safe to pass to client components. */
export interface InvoiceSummary {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  dueDate: Date;
  totalAmount: string;
  currency: string;
  clientName: string;
}

export interface OverdueInvoice {
  invoice: InvoiceSummary;
  daysOverdue: number;
}

export interface UpcomingInvoice {
  invoice: InvoiceSummary;
  daysUntilDue: number;
}

export interface DashboardAnalytics {
  /** One series per currency paid in, the user's own currency first. */
  income: IncomeSeries[];
  /** Sent and not yet paid, per currency. Drafts are not owed yet. */
  outstanding: CurrencyTotal[];
  overdueInvoices: OverdueInvoice[];
  upcomingInvoices: UpcomingInvoice[];
}

const LIST_LIMIT = 10;

const summarySelect = {
  id: true,
  invoiceNumber: true,
  status: true,
  dueDate: true,
  totalAmount: true,
  currency: true,
  client: { select: { name: true } },
} as const;

function toSummary(invoice: {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  dueDate: Date;
  totalAmount: { toString(): string };
  currency: string;
  client: { name: string };
}): InvoiceSummary {
  return {
    id: invoice.id,
    invoiceNumber: invoice.invoiceNumber,
    status: invoice.status,
    dueDate: invoice.dueDate,
    totalAmount: invoice.totalAmount.toString(),
    currency: invoice.currency,
    clientName: invoice.client.name,
  };
}

/** The last twelve `YYYY-MM` keys, oldest first, ending with `now`'s month (UTC). */
export function lastTwelveMonths(now: Date): string[] {
  const months: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    months.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return months;
}

/** Paid income of the last twelve months per currency, summed by the database. */
export async function getIncomeByCurrency(userId: string, defaultCurrency: string, now = new Date()): Promise<IncomeSeries[]> {
  const months = lastTwelveMonths(now);
  const from = new Date(`${months[0]}-01T00:00:00Z`);

  const rows = await prisma.$queryRaw<{ month: string; currency: string; amount: string }[]>`
    SELECT to_char(date_trunc('month', paid_at), 'YYYY-MM') AS month,
           currency,
           SUM(total_amount)::text AS amount
    FROM invoices
    WHERE user_id = ${userId} AND status = 'PAID' AND paid_at >= ${from}
    GROUP BY 1, 2`;

  const byCurrency = new Map<string, { months: Map<string, number>; total: Prisma.Decimal }>();
  for (const row of rows) {
    let series = byCurrency.get(row.currency);
    if (!series) {
      byCurrency.set(row.currency, (series = { months: new Map(), total: new Prisma.Decimal(0) }));
    }
    series.months.set(row.month, Number(row.amount));
    series.total = series.total.plus(row.amount);
  }

  const income = [...byCurrency.entries()].map(([currency, series]) => ({
    currency,
    months: months.map((month) => ({ month, amount: series.months.get(month) ?? 0 })),
    total: series.total.toString(),
  }));
  return sortTotals(income, defaultCurrency);
}

/** Totals per currency of the invoices matching `where`. */
export async function sumByCurrency(where: object, defaultCurrency: string): Promise<CurrencyTotal[]> {
  const groups = await prisma.invoice.groupBy({
    by: ["currency"],
    where,
    _sum: { totalAmount: true },
  });
  return sortTotals(
    groups.map((g) => ({ currency: g.currency, amount: (g._sum.totalAmount ?? 0).toString() })),
    defaultCurrency
  );
}

export async function getDashboardAnalytics(userId: string, defaultCurrency: string, now = new Date()): Promise<DashboardAnalytics> {
  const today = startOfUtcDay(now);
  const weekAhead = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [income, outstanding, overdue, upcoming] = await Promise.all([
    getIncomeByCurrency(userId, defaultCurrency, now),
    sumByCurrency({ userId, status: { in: AWAITING_PAYMENT } }, defaultCurrency),
    prisma.invoice.findMany({
      where: { userId, ...overdueWhere(today) },
      select: summarySelect,
      orderBy: { dueDate: "asc" },
      take: LIST_LIMIT,
    }),
    prisma.invoice.findMany({
      where: { userId, status: { in: ["SENT", "VIEWED"] }, dueDate: { gte: today, lte: weekAhead } },
      select: summarySelect,
      orderBy: { dueDate: "asc" },
      take: LIST_LIMIT,
    }),
  ]);

  return {
    income,
    outstanding,
    overdueInvoices: overdue.map((inv) => ({
      invoice: { ...toSummary(inv), status: "OVERDUE" },
      daysOverdue: daysOverdue(inv.dueDate, today),
    })),
    upcomingInvoices: upcoming.map((inv) => ({
      invoice: toSummary(inv),
      daysUntilDue: daysUntilDue(inv.dueDate, today),
    })),
  };
}
