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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
        <ArrowLeft className="h-4 w-4" /> Invoices
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">{invoice.invoiceNumber}</h1>
            <Badge variant={status === "OVERDUE" ? "destructive" : "secondary"}>{status}</Badge>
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
        <p className="text-3xl font-bold">{money(invoice.totalAmount)}</p>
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
            trigger={<Button variant="outline" size="sm"><Ban className="mr-2 h-4 w-4" /> Void</Button>}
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
            trigger={<Button variant="outline" size="sm"><Trash2 className="mr-2 h-4 w-4" /> Delete draft</Button>}
            title={`Delete ${invoice.invoiceNumber}?`}
            description={<p>The draft was never sent, so nothing is kept. This can&apos;t be undone.</p>}
            confirmLabel="Delete draft"
            destructive
            action={deleteInvoice.bind(null, invoice.id)}
            redirectTo="/invoices"
          />
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Items</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="pb-2 font-medium">Description</th>
                <th className="pb-2 font-medium text-right">Qty</th>
                <th className="pb-2 font-medium text-right">Price</th>
                <th className="pb-2 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((item) => (
                <tr key={item.id} className="border-b">
                  <td className="py-2">{item.description}</td>
                  <td className="py-2 text-right">{item.quantity.toString()}</td>
                  <td className="py-2 text-right">{money(item.price)}</td>
                  <td className="py-2 text-right">{money(item.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3} className="pt-3 text-right font-semibold">Total</td>
                <td className="pt-3 text-right font-bold">{money(invoice.totalAmount)}</td>
              </tr>
            </tfoot>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
