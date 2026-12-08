import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { format } from "date-fns";
import { ArrowLeft, Ban, Trash2 } from "lucide-react";
import { deleteInvoice, getInvoice, updateInvoiceStatus } from "@/actions/invoices";
import { getClients } from "@/actions/clients";
import { ConfirmAction } from "@/components/confirm-action";
import { CopyLinkButton } from "@/components/copy-link-button";
import { DownloadPDFButton } from "@/components/download-pdf-button";
import { InvoiceDialog } from "@/components/invoice-dialog";
import { MarkPaidButton } from "@/components/mark-paid-button";
import { SendInvoiceDialog } from "@/components/send-invoice-dialog";
import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { effectiveStatus, formatDueDate } from "@/lib/invoice-status";
import { formatMoney } from "@/lib/money";
import { getUserSettings } from "@/lib/settings";
import { getAbsoluteUrl } from "@/lib/utils";

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const invoice = await getInvoice(id);
  if (!invoice) {
    notFound();
  }

  const status = effectiveStatus(invoice.status, invoice.dueDate);
  const isDraft = invoice.status === "DRAFT";
  const isFinal = invoice.status === "PAID" || invoice.status === "VOID";
  const [clients, settings] = isDraft ? await Promise.all([getClients(), getUserSettings(userId)]) : [[], null];
  const money = (amount: { toString(): string }) => formatMoney(amount, invoice.currency);

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <Link href="/invoices" className="text-sm text-muted-foreground hover:text-foreground flex items-center gap-1 w-fit">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Invoices
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl">{invoice.invoiceNumber}</h1>
            <InvoiceStatusBadge status={status} />
          </div>
          <p className="text-muted-foreground mt-1">
            <Link href={`/clients/${invoice.client.id}`} className="hover:underline">{invoice.client.name}</Link>
            {" · "}Issued {format(invoice.issueDate, "MMM d, yyyy")} · Due {formatDueDate(invoice.dueDate)}
          </p>
          {invoice.paidAt && (
            <p className="text-sm text-muted-foreground mt-1">
              Paid {format(invoice.paidAt, "MMM d, yyyy")}
              {invoice.paymentMethod && ` (${invoice.paymentMethod})`}
            </p>
          )}
        </div>
        <p className="fig text-3xl">{money(invoice.totalAmount)}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {isDraft && settings && (
          <InvoiceDialog
            clients={clients}
            paymentTermsDays={settings.paymentTermsDays}
            currency={invoice.currency}
            invoice={{
              id: invoice.id,
              clientId: invoice.clientId,
              dueDate: invoice.dueDate.toISOString().slice(0, 10),
              items: invoice.items.map((item) => ({
                description: item.description,
                quantity: item.quantity.toString(),
                price: item.price.toString(),
              })),
            }}
          />
        )}
        <SendInvoiceDialog
          invoiceId={invoice.id}
          invoiceNumber={invoice.invoiceNumber}
          clientName={invoice.client.name}
          clientEmail={invoice.client.email}
          disabled={isFinal}
        />
        <MarkPaidButton invoiceId={invoice.id} invoiceNumber={invoice.invoiceNumber} disabled={isFinal || isDraft} />
        <DownloadPDFButton invoiceId={invoice.id} invoiceNumber={invoice.invoiceNumber} />
        {!isDraft && invoice.status !== "VOID" && <CopyLinkButton url={getAbsoluteUrl(`/invoice/${invoice.publicToken}`)} />}
        {!isFinal && !isDraft && (
          <ConfirmAction
            trigger={<Button variant="outline" size="sm"><Ban aria-hidden="true" className="mr-2 h-4 w-4" /> Void</Button>}
            title={`Void ${invoice.invoiceNumber}?`}
            description={
              <p>
                The invoice stays on record as void and can no longer be paid; the client&apos;s link shows it as void.
                This can&apos;t be undone. To bill again, create a new invoice.
              </p>
            }
            confirmLabel="Void invoice"
            destructive
            action={updateInvoiceStatus.bind(null, invoice.id, "VOID", undefined)}
          />
        )}
        {isDraft && (
          <ConfirmAction
            trigger={<Button variant="outline" size="sm"><Trash2 aria-hidden="true" className="mr-2 h-4 w-4" /> Delete draft</Button>}
            title={`Delete ${invoice.invoiceNumber}?`}
            description={<p>The draft was never sent, so nothing is kept. This can&apos;t be undone.</p>}
            confirmLabel="Delete draft"
            destructive
            action={deleteInvoice.bind(null, invoice.id)}
            redirectTo="/invoices"
          />
        )}
      </div>

      <section className="flex flex-col gap-2" aria-labelledby="items-heading">
        <h2 id="items-heading" className="px-1 text-[length:var(--text-md)] tracking-normal">Items</h2>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoice.items.map((item) => (
              <TableRow key={item.id}>
                <TableCell>{item.description}</TableCell>
                <TableCell className="fig text-right">{item.quantity.toString()}</TableCell>
                <TableCell className="fig whitespace-nowrap text-right">{money(item.price)}</TableCell>
                <TableCell className="fig whitespace-nowrap text-right">{money(item.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={3} className="text-right font-semibold">Total</TableCell>
              <TableCell className="fig whitespace-nowrap text-right font-semibold">{money(invoice.totalAmount)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </section>
    </div>
  );
}
