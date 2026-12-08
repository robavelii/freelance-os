import Link from "next/link";
import type { OverdueInvoice } from "@/lib/analytics";
import { formatMoney } from "@/lib/money";

interface OverdueInvoicesProps {
  invoices: OverdueInvoice[];
}

export function OverdueInvoices({ invoices }: OverdueInvoicesProps) {
  if (invoices.length === 0) {
    return <p className="py-4 text-center text-sm text-muted-foreground">No overdue invoices</p>;
  }

  return (
    <ul className="-mx-2 flex flex-col">
      {invoices.map(({ invoice, daysOverdue }) => (
        <li key={invoice.id} className="border-b last:border-0">
          <Link
            href={`/invoices/${invoice.id}`}
            className="flex items-center justify-between gap-4 rounded-[var(--radius-input)] px-2 py-3 transition-colors duration-[var(--dur-micro)] hover:bg-muted"
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-sm font-medium">{invoice.invoiceNumber}</span>
              <span className="truncate text-xs text-muted-foreground">{invoice.clientName}</span>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-0.5">
              <span className="fig text-sm">{formatMoney(invoice.totalAmount, invoice.currency)}</span>
              <span className="text-xs font-medium text-destructive">
                {daysOverdue} {daysOverdue === 1 ? "day" : "days"} overdue
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
