"use client"

import { Trash2 } from "lucide-react"
import { deleteExpense } from "@/actions/expenses"
import { ConfirmAction } from "@/components/confirm-action"
import { Button } from "@/components/ui/button"

export function DeleteExpenseButton({ expenseId, description }: { expenseId: string; description: string }) {
  return (
    <ConfirmAction
      trigger={
        <Button variant="ghost" size="icon" aria-label={`Delete expense: ${description}`}>
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      }
      title="Delete this expense?"
      description={<p>&ldquo;{description}&rdquo; will be removed. This can&apos;t be undone.</p>}
      confirmLabel="Delete expense"
      destructive
      action={() => deleteExpense(expenseId)}
    />
  )
}
