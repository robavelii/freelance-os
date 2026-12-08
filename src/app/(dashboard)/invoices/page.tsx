import { getInvoices, type InvoiceStatus } from "@/actions/invoices";
import { getClients } from "@/actions/clients";
import { InvoiceDialog } from "@/components/invoice-dialog";
import { InvoiceStatusFilter } from "@/components/invoice-status-filter";
import { DownloadPDFButton } from "@/components/download-pdf-button";
import { SendInvoiceDialog } from "@/components/send-invoice-dialog";
import { MarkPaidButton } from "@/components/mark-paid-button";
import { ExportCSVButton } from "@/components/export-csv-button";
import { Figures } from "@/components/figures";
import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import { PageHeader } from "@/components/page-header";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { format } from "date-fns";
import Link from "next/link";
import { Pagination } from "@/components/pagination";
import { pageCount, parsePage } from "@/lib/pagination";
import { auth } from "@clerk/nextjs/server";
import { getUserSettings } from "@/lib/settings";
import { sumByCurrency } from "@/lib/analytics";
import { formatMoney, formatTotals } from "@/lib/money";
import { AWAITING_PAYMENT, effectiveStatus, formatDueDate, startOfUtcDay } from "@/lib/invoice-status";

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
      <PageHeader title="Invoices">
        <ExportCSVButton endpoint="invoices" />
        <InvoiceStatusFilter />
        <InvoiceDialog clients={clients} paymentTermsDays={settings.paymentTermsDays} currency={settings.currency} />
      </PageHeader>

      <Figures
        items={[
          { label: "Total Invoiced", value: formatTotals(invoiced, settings.currency) },
          { label: "Total Paid", value: formatTotals(paid, settings.currency) },
          { label: "Outstanding", value: formatTotals(outstanding, settings.currency) },
        ]}
      />

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Invoice</TableHead>
            <TableHead className="hidden sm:table-cell">Client</TableHead>
            <TableHead className="hidden lg:table-cell">Issue Date</TableHead>
            <TableHead className="hidden md:table-cell">Due Date</TableHead>
            <TableHead className="hidden text-right lg:table-cell">Items</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="hidden md:table-cell"><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {invoices.map((invoice) => {
            const status = effectiveStatus(invoice.status, invoice.dueDate, today);
            return (
              <TableRow key={invoice.id}>
                <TableCell className="whitespace-nowrap font-medium">
                  <Link href={`/invoices/${invoice.id}`} className="underline-offset-4 hover:underline">{invoice.invoiceNumber}</Link>
                  {/* On a phone the client rides under the number; the actions are on the invoice's own page. */}
                  <span className="block text-xs font-normal text-muted-foreground sm:hidden">{invoice.client.name}</span>
                </TableCell>
                <TableCell className="hidden sm:table-cell">{invoice.client.name}</TableCell>
                <TableCell className="hidden whitespace-nowrap text-muted-foreground lg:table-cell">{format(invoice.issueDate, "MMM d, yyyy")}</TableCell>
                <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">{formatDueDate(invoice.dueDate)}</TableCell>
                <TableCell className="fig hidden text-right lg:table-cell">{invoice._count.items}</TableCell>
                <TableCell className="fig whitespace-nowrap text-right">{formatMoney(invoice.totalAmount, invoice.currency)}</TableCell>
                <TableCell><InvoiceStatusBadge status={status} /></TableCell>
                <TableCell className="hidden py-2 md:table-cell">
                  <div className="flex justify-end gap-2">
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
                </TableCell>
              </TableRow>
            );
          })}
          {invoices.length === 0 && <TableEmpty colSpan={8}>No invoices yet. Create one to get started.</TableEmpty>}
        </TableBody>
      </Table>
      <Pagination page={page} pageCount={pageCount(total)} path="/invoices" params={{ status: params.status }} />
    </div>
  );
}
