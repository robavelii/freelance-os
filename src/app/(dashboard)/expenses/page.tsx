import { getExpenses } from "@/actions/expenses";
import { ExpenseDialog } from "@/components/expense-dialog";
import { DeleteExpenseButton } from "@/components/delete-expense-button";
import { ExportCSVButton } from "@/components/export-csv-button";
import { Figures } from "@/components/figures";
import { PageHeader } from "@/components/page-header";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
      <PageHeader title="Expenses">
        <ExportCSVButton endpoint="expenses" />
        <ExpenseDialog />
      </PageHeader>

      <Figures items={[{ label: "Total Expenses", value: formatMoney(totalExpenses, settings.currency) }]} />

      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead>Date</TableHead>
            <TableHead>Description</TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead><span className="sr-only">Delete</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {expenses.map((expense) => (
            <TableRow key={expense.id}>
              <TableCell className="whitespace-nowrap text-muted-foreground">{format(expense.date, "MMM d, yyyy")}</TableCell>
              <TableCell className="font-medium">{expense.description}</TableCell>
              <TableCell className="fig whitespace-nowrap text-right">{formatMoney(expense.amount, settings.currency)}</TableCell>
              <TableCell className="w-12 py-1 text-right">
                <DeleteExpenseButton expenseId={expense.id} description={expense.description} />
              </TableCell>
            </TableRow>
          ))}
          {expenses.length === 0 && (
            <TableEmpty colSpan={4}>No expenses recorded yet. Add one to start tracking.</TableEmpty>
          )}
        </TableBody>
      </Table>
      <Pagination page={page} pageCount={pageCount(count)} path="/expenses" />
    </div>
  );
}
