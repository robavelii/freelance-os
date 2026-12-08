"use client";

import Link from "next/link";
import type { UpcomingInvoice } from "@/lib/analytics";
import { formatMoney } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "lucide-react";

interface UpcomingInvoicesProps {
  invoices: UpcomingInvoice[];
}

export function UpcomingInvoices({ invoices }: UpcomingInvoicesProps) {
  if (invoices.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
        <Calendar className="h-8 w-8 mb-2 opacity-50" />
        <p className="text-sm">No upcoming invoices</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {invoices.map(({ invoice, daysUntilDue }) => {
        return (
          <Link
            key={invoice.id}
            href={`/invoices/${invoice.id}`}
            className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
          >
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">{invoice.invoiceNumber}</span>
              <span className="text-xs text-muted-foreground">{invoice.clientName}</span>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="text-sm font-bold">
                {formatMoney(invoice.totalAmount, invoice.currency)}
              </span>
              <Badge variant={daysUntilDue <= 2 ? "secondary" : "outline"} className="text-xs">
                {daysUntilDue === 0
                  ? "Due today"
                  : daysUntilDue === 1
                  ? "Due tomorrow"
                  : `Due in ${daysUntilDue} days`}
              </Badge>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
