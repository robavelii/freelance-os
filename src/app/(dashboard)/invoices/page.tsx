import { getInvoices, type InvoiceStatus } from "@/actions/invoices";
import { getClients } from "@/actions/clients";
import { InvoiceDialog } from "@/components/invoice-dialog";
import { InvoiceStatusFilter } from "@/components/invoice-status-filter";
import { DownloadPDFButton } from "@/components/download-pdf-button";
import { SendInvoiceDialog } from "@/components/send-invoice-dialog";
import { MarkPaidButton } from "@/components/mark-paid-button";
import { ExportCSVButton } from "@/components/export-csv-button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import Link from "next/link";
import { Pagination } from "@/components/pagination";
import { pageCount, parsePage } from "@/lib/pagination";
import { auth } from "@clerk/nextjs/server";
import { getUserSettings } from "@/lib/settings";
import { sumByCurrency } from "@/lib/analytics";
import { formatMoney, formatTotals } from "@/lib/money";
import { AWAITING_PAYMENT, effectiveStatus, formatDueDate, startOfUtcDay } from "@/lib/invoice-status";

const statusColors: Record<string, string> = {
  DRAFT: "bg-gray-500",
  SENT: "bg-blue-500",
  VIEWED: "bg-yellow-500",
  PAID: "bg-green-500",
  OVERDUE: "bg-red-500",
  VOID: "bg-gray-400",
};

interface InvoicesPageProps {
  searchParams: Promise<{ status?: string; page?: string }>;
}

export default async function InvoicesPage({ searchParams }: InvoicesPageProps) {
  const params = await searchParams;
  const statusFilter = params.status as InvoiceStatus | "ALL" | undefined;
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const settings = await getUserSettings(userId);
  const page = parsePage(params.page);
  const [{ invoices, total }, clients, invoiced, paid, outstanding] = await Promise.all([
    getInvoices(statusFilter, page),
    getClients(),
    // Drafts and void invoices were never billed.
    sumByCurrency({ userId, status: { in: [...AWAITING_PAYMENT, "PAID"] } }, settings.currency),
    sumByCurrency({ userId, status: "PAID" }, settings.currency),
    sumByCurrency({ userId, status: { in: AWAITING_PAYMENT } }, settings.currency),
  ]);
  const today = startOfUtcDay();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Invoices</h1>
        <div className="flex flex-wrap items-center gap-2">
          <ExportCSVButton endpoint="invoices" />
          <InvoiceStatusFilter />
          <InvoiceDialog clients={clients} paymentTermsDays={settings.paymentTermsDays} currency={settings.currency} />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Total Invoiced</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{formatTotals(invoiced, settings.currency)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Total Paid</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-green-600">{formatTotals(paid, settings.currency)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Outstanding</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-orange-600">{formatTotals(outstanding, settings.currency)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4">
        {invoices.map((invoice) => {
          const status = effectiveStatus(invoice.status, invoice.dueDate, today);
          return (
          <Card key={invoice.id}>
            <CardHeader>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>
                    <Link href={`/invoices/${invoice.id}`} className="hover:underline">{invoice.invoiceNumber}</Link>
                  </CardTitle>
                  <CardDescription>{invoice.client.name}</CardDescription>
                </div>
                <Badge className={`w-fit ${statusColors[status]}`}>
                  {status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm text-muted-foreground">
                  <p>Issue Date: {format(invoice.issueDate, "MMM d, yyyy")}</p>
                  <p>Due Date: {formatDueDate(invoice.dueDate)}</p>
                  <p className="mt-2">{invoice._count.items} item{invoice._count.items === 1 ? "" : "s"}</p>
                </div>
                <div className="flex flex-col items-start gap-2 sm:items-end">
                  <p className="text-2xl font-bold">{formatMoney(invoice.totalAmount, invoice.currency)}</p>
                  <div className="flex flex-wrap gap-2">
                    <SendInvoiceDialog
                      invoiceId={invoice.id}
                      invoiceNumber={invoice.invoiceNumber}
                      clientName={invoice.client.name}
                      clientEmail={invoice.client.email}
                      disabled={invoice.status === "PAID" || invoice.status === "VOID"}
                    />
                    <MarkPaidButton
                      invoiceId={invoice.id}
                      invoiceNumber={invoice.invoiceNumber}
                      disabled={invoice.status === "PAID" || invoice.status === "VOID"}
                    />
                    <DownloadPDFButton 
                      invoiceId={invoice.id} 
                      invoiceNumber={invoice.invoiceNumber} 
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
          );
        })}
        {invoices.length === 0 && (
          <div className="text-center py-10 text-muted-foreground">
            No invoices yet. Create one to get started.
          </div>
        )}
        <Pagination page={page} pageCount={pageCount(total)} path="/invoices" params={{ status: params.status }} />
      </div>
    </div>
  );
}
