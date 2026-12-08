import { getExpenses } from "@/actions/expenses";
import { ExpenseDialog } from "@/components/expense-dialog";
import { DeleteExpenseButton } from "@/components/delete-expense-button";
import { ExportCSVButton } from "@/components/export-csv-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format } from "date-fns";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { getUserSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { Pagination } from "@/components/pagination";
import { pageCount, parsePage } from "@/lib/pagination";

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = parsePage((await searchParams).page);
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  // Expenses carry no currency of their own: they are in the user's currency.
  const [{ expenses, total: count }, settings, total] = await Promise.all([
    getExpenses(page),
    getUserSettings(userId),
    prisma.expense.aggregate({ where: { userId }, _sum: { amount: true } }),
  ]);
  const totalExpenses = total._sum.amount ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Expenses</h1>
        <div className="flex items-center gap-2">
          <ExportCSVButton endpoint="expenses" />
          <ExpenseDialog />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Total Expenses</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-bold">{formatMoney(totalExpenses, settings.currency)}</p>
        </CardContent>
      </Card>

      <div className="grid gap-4">
        {expenses.map((expense: any) => (
          <Card key={expense.id}>
            <CardContent className="flex items-center justify-between p-4">
              <div className="flex flex-col gap-1">
                <span className="font-medium">{expense.description}</span>
                <span className="text-sm text-muted-foreground">
                  {format(expense.date, "MMM d, yyyy")}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <span className="text-lg font-bold">{formatMoney(expense.amount, settings.currency)}</span>
                <DeleteExpenseButton expenseId={expense.id} description={expense.description} />
              </div>
            </CardContent>
          </Card>
        ))}
        {expenses.length === 0 && (
          <div className="text-center py-10 text-muted-foreground">
            No expenses recorded yet. Add one to start tracking.
          </div>
        )}
        <Pagination page={page} pageCount={pageCount(count)} path="/expenses" />
      </div>
    </div>
  );
}
