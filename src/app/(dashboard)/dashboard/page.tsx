import { getDashboardStats } from "@/actions/dashboard";
import { getDashboardAnalytics } from "@/lib/analytics";
import { format } from "date-fns";
import { IncomeChart } from "@/components/income-chart";
import { OverdueInvoices } from "@/components/overdue-invoices";
import { UpcomingInvoices } from "@/components/upcoming-invoices";
import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import { auth } from "@clerk/nextjs/server";
import Link from "next/link";
import { formatMoney, formatTotals } from "@/lib/money";
import { formatDuration } from "@/lib/invoice-status";

/** One region of the dashboard: a plain heading, then its rows. */
function Panel({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`flex min-w-0 flex-col gap-4 rounded-card border bg-card p-5 shadow-[var(--shadow-card)] ${className}`}>
      <h2 className="text-[length:var(--text-md)] font-semibold tracking-normal">{title}</h2>
      {children}
    </section>
  );
}

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const stats = await getDashboardStats();
  const analytics = await getDashboardAnalytics(userId, stats.currency);
  const [mainIncome, ...otherIncome] = analytics.income;

  const figures = [
    { label: "Outstanding", value: formatTotals(analytics.outstanding, stats.currency), note: "Sent and not yet paid" },
    { label: "Clients", value: String(stats.totalClients), note: "All clients" },
    { label: "Active Projects", value: String(stats.activeProjects), note: "In progress" },
    { label: "Hours Tracked", value: `${(stats.trackedSeconds / 3600).toFixed(1)}h`, note: "All finished time entries" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl">Dashboard</h1>
          <p className="text-muted-foreground">Overview of your freelance business.</p>
        </div>
        <p className="text-sm text-muted-foreground">Last updated: {format(new Date(), "MMM d, h:mm a")}</p>
      </div>

      {/* The figures, in one ruled row: each says what it counts. */}
      {/* Phone: what is owed takes the first line, the three counts share the second. */}
      <dl className="grid grid-cols-3 overflow-hidden rounded-card border bg-card shadow-[var(--shadow-card)] lg:grid-cols-4">
        {figures.map((f, i) => (
          <div
            key={f.label}
            className={
              i === 0
                ? "col-span-3 flex min-w-0 flex-col gap-1 border-b p-5 lg:col-span-1 lg:border-b-0"
                : `flex min-w-0 flex-col gap-1 p-4 sm:p-5 ${i > 1 ? "border-l" : ""} lg:border-l`
            }
          >
            <dt className="text-sm font-medium text-muted-foreground">{f.label}</dt>
            <dd className={`fig text-foreground ${i === 0 ? "text-2xl" : "text-xl sm:text-2xl"}`}>{f.value}</dd>
            <dd className="text-xs text-muted-foreground">{f.note}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title={`Paid per month, last 12 months${mainIncome ? ` (${mainIncome.currency})` : ""}`}
        >
          {mainIncome ? (
            <IncomeChart data={mainIncome.months} currency={mainIncome.currency} />
          ) : (
            <p className="py-12 text-center text-sm text-muted-foreground">No invoices paid in the last 12 months.</p>
          )}
          {otherIncome.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Also paid in other currencies:{" "}
              <span className="fig">
                {formatTotals(otherIncome.map((s) => ({ currency: s.currency, amount: s.total })), stats.currency)}
              </span>
            </p>
          )}
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel title="Overdue Invoices">
            <OverdueInvoices invoices={analytics.overdueInvoices} />
          </Panel>
          <Panel title="Upcoming (Next 7 Days)">
            <UpcomingInvoices invoices={analytics.upcomingInvoices} />
          </Panel>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Recent Time Entries">
          {stats.recentTimeEntries.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No time entries yet</p>
          ) : (
            <ul className="-mx-2 flex flex-col">
              {stats.recentTimeEntries.map((entry) => (
                <li key={entry.id} className="flex items-center justify-between gap-4 border-b px-2 py-3 last:border-0">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-sm font-medium">{entry.description || "No description"}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {entry.project.name} · {entry.project.client.name}
                    </span>
                  </div>
                  <span className="fig shrink-0 text-sm">
                    {entry.duration != null ? formatDuration(entry.duration) : "Running"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Recent Invoices">
          {stats.recentInvoices.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">No invoices yet</p>
          ) : (
            <ul className="-mx-2 flex flex-col">
              {stats.recentInvoices.map((invoice) => (
                <li key={invoice.id} className="border-b last:border-0">
                  <Link
                    href={`/invoices/${invoice.id}`}
                    className="flex items-center justify-between gap-4 rounded-[var(--radius-input)] px-2 py-3 transition-colors duration-[var(--dur-micro)] hover:bg-muted"
                  >
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-sm font-medium">{invoice.invoiceNumber}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {invoice.client.name} · {format(invoice.issueDate, "MMM d, yyyy")}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="fig text-sm">{formatMoney(invoice.totalAmount, invoice.currency)}</span>
                      <InvoiceStatusBadge status={invoice.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
