"use client";

import Link from "next/link";
import type { OverdueInvoice } from "@/lib/analytics";
import { formatMoney } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle } from "lucide-react";

interface OverdueInvoicesProps {
  invoices: OverdueInvoice[];
}

export function OverdueInvoices({ invoices }: OverdueInvoicesProps) {
  if (invoices.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
        <AlertTriangle className="h-8 w-8 mb-2 opacity-50" />
        <p className="text-sm">No overdue invoices</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {invoices.map(({ invoice, daysOverdue }) => (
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
            <Badge variant="destructive" className="text-xs">
              {daysOverdue} {daysOverdue === 1 ? "day" : "days"} overdue
            </Badge>
          </div>
        </Link>
      ))}
    </div>
  );
}
