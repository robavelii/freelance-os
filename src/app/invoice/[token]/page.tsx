import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getInvoiceByToken, markInvoiceAsViewed } from "@/lib/public-invoice";
import { format } from "date-fns";
import { PayInvoiceButton } from "@/components/pay-invoice-button";
import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import { formatMoney } from "@/lib/money";
import { effectiveStatus, formatDueDate } from "@/lib/invoice-status";

const statusLabels: Record<string, string> = {
  DRAFT: "Draft",
  SENT: "Sent",
  VIEWED: "Viewed",
  PAID: "Paid",
  OVERDUE: "Overdue",
  VOID: "Void",
};

/** Invoices are private documents behind an unguessable link: keep them out of search engines. */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

interface PublicInvoicePageProps {
  params: Promise<{ token: string }>;
}

/**
 * The settled state pressed into the stock (Coral): the word in coral ink,
 * pushed into the paper by an offset shade and left uneven by a noise mask.
 */
function PaidStamp() {
  return (
    <>
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <filter id="press" x="-10%" y="-20%" width="120%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="7" result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.9 1.35" result="mask" />
          <feComposite in="SourceGraphic" in2="mask" operator="in" result="inked" />
          <feOffset in="SourceAlpha" dx="0.6" dy="0.8" result="wall" />
          <feComposite in="wall" in2="SourceAlpha" operator="out" result="edge" />
          <feFlood floodColor="black" floodOpacity="0.18" />
          <feComposite in2="edge" operator="in" result="shade" />
          <feMerge>
            <feMergeNode in="inked" />
            <feMergeNode in="shade" />
          </feMerge>
        </filter>
      </svg>
      <span
        aria-hidden="true"
        className="inline-block -rotate-6 select-none rounded-[var(--radius-input)] border-2 border-paid px-3 py-0.5 text-3xl font-semibold tracking-[var(--tracking-display)] text-paid [filter:url(#press)]"
      >
        Paid
      </span>
    </>
  );
}

/** A label above its value: sentence case, muted, never tracked capitals. */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * Public Invoice View Page
 *
 * Displays invoice details including line items, totals, and payment status.
 * Updates invoice status to VIEWED on first access (if SENT).
 * Shows 404 for invalid tokens.
 */
export default async function PublicInvoicePage({ params }: PublicInvoicePageProps) {
  const { token } = await params;

  // Handle invalid token gracefully
  if (!token) {
    notFound();
  }

  const invoice = await getInvoiceByToken(token);

  // Show 404 page for invalid/missing tokens
  if (!invoice) {
    notFound();
  }

  // Update status to VIEWED on first access (if SENT)
  await markInvoiceAsViewed(token);

  const formatCurrency = (amount: { toString(): string }) => formatMoney(amount, invoice.currency);
  // Past its due date it is overdue, even before the nightly job stores that.
  const status = effectiveStatus(invoice.status, invoice.dueDate);
  const canPay = status === "OVERDUE" || status === "SENT" || status === "VIEWED";

  return (
    <div className="desk min-h-screen px-4 py-8 sm:py-14">
      <main className="mx-auto flex max-w-3xl flex-col gap-6">
        <article className="stock relative flex flex-col gap-10 p-6 sm:p-12" aria-labelledby="invoice-title">
          {/* From (Business), and the invoice's own name and state */}
          <header className="flex flex-col-reverse gap-8 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex flex-col gap-1">
              {invoice.user.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- the owner's uploaded logo, any host
                <img src={invoice.user.logoUrl} alt="Business logo" className="mb-2 h-12 w-auto object-contain object-left" />
              )}
              <p className="text-xs font-medium text-muted-foreground">From</p>
              <p className="font-semibold">{invoice.user.businessName || invoice.user.name || "Business Name"}</p>
              {invoice.user.businessAddress && (
                <p className="whitespace-pre-line text-sm text-muted-foreground">{invoice.user.businessAddress}</p>
              )}
            </div>
            <div className="flex flex-col gap-2 sm:items-end sm:text-right">
              <p className="text-sm text-muted-foreground">Invoice</p>
              <h1 id="invoice-title" className="fig text-3xl tracking-normal">{invoice.invoiceNumber}</h1>
              <InvoiceStatusBadge status={status} className="w-fit" />
            </div>
          </header>

          {/* To (Client), and the invoice details */}
          <div className="grid gap-8 border-y py-6 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <h2 className="text-xs font-medium tracking-normal text-muted-foreground">Bill To</h2>
              <p className="font-semibold">{invoice.client.name}</p>
              {invoice.client.company && <p className="text-sm text-muted-foreground">{invoice.client.company}</p>}
              {invoice.client.address && (
                <p className="whitespace-pre-line text-sm text-muted-foreground">{invoice.client.address}</p>
              )}
              {invoice.client.email && <p className="text-sm text-muted-foreground">{invoice.client.email}</p>}
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <Field label="Invoice Number"><span className="fig">{invoice.invoiceNumber}</span></Field>
              <Field label="Status">{statusLabels[status]}</Field>
              <Field label="Issue Date">{format(invoice.issueDate, "MMM d, yyyy")}</Field>
              <Field label="Due Date">{formatDueDate(invoice.dueDate)}</Field>
            </dl>
          </div>

          {/* Line Items Table */}
          <section aria-labelledby="items-title" className="flex flex-col gap-3">
            <h2 id="items-title" className="text-sm font-medium tracking-normal">Items</h2>
            <div className="-mx-2 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-ink-3 text-left">
                    <th className="px-2 pb-2 text-xs font-medium text-muted-foreground">Description</th>
                    <th className="px-2 pb-2 text-right text-xs font-medium text-muted-foreground">Qty</th>
                    <th className="px-2 pb-2 text-right text-xs font-medium text-muted-foreground">Price</th>
                    <th className="px-2 pb-2 text-right text-xs font-medium text-muted-foreground">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items.map((item) => (
                    <tr key={item.id} className="border-b">
                      <td className="px-2 py-3">{item.description}</td>
                      <td className="fig px-2 py-3 text-right">{Number(item.quantity)}</td>
                      <td className="fig whitespace-nowrap px-2 py-3 text-right">{formatCurrency(item.price)}</td>
                      <td className="fig whitespace-nowrap px-2 py-3 text-right">{formatCurrency(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th colSpan={3} scope="row" className="px-2 pt-4 text-right font-semibold">Total</th>
                    <td className="fig whitespace-nowrap px-2 pt-4 text-right text-xl">{formatCurrency(invoice.totalAmount)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>

          {/* Payment Status Message */}
          {status === "PAID" && (
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="font-medium">
                This invoice has been paid
                {invoice.paidAt && ` on ${format(invoice.paidAt, "MMM d, yyyy")}`}
              </p>
              <PaidStamp />
            </div>
          )}

          {canPay && (
            <div className="flex flex-col gap-4 rounded-[var(--radius-card)] border bg-paper-2 p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className={status === "OVERDUE" ? "font-medium text-destructive" : "font-medium"}>
                {status === "OVERDUE"
                  ? `This invoice is overdue. Payment was due on ${formatDueDate(invoice.dueDate)}.`
                  : `Payment due by ${formatDueDate(invoice.dueDate)}`}
              </p>
              <div className="sm:w-48">
                <PayInvoiceButton publicToken={invoice.publicToken} />
              </div>
            </div>
          )}
        </article>

        {/* Footer */}
        <footer className="text-center text-sm text-muted-foreground">
          <p className="mx-auto">Powered by FreelanceOS</p>
        </footer>
      </main>
    </div>
  );
}
