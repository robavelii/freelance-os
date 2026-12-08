"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { pageArgs, parsePage } from "@/lib/pagination";
import { ensureUser } from "@/lib/users";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dateInput, httpsUrl, id as idSchema, money, requiredText } from "@/lib/validation";

const expenseSchema = z.object({
  description: requiredText(500, "Description is required"),
  amount: money,
  date: dateInput,
  receiptUrl: z.preprocess((v) => (v === "" ? undefined : v), httpsUrl.optional()),
});

export async function getExpenses(page = 1) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const [expenses, total] = await Promise.all([
    prisma.expense.findMany({
      where: { userId },
      orderBy: [{ date: "desc" }, { id: "desc" }],
      ...pageArgs(parsePage(String(page))),
    }),
    prisma.expense.count({ where: { userId } }),
  ]);
  return { expenses, total };
}

export async function createExpense(prevState: unknown, formData: FormData) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized" };

  const data = Object.fromEntries(formData.entries());
  const parsed = expenseSchema.safeParse(data);

  if (!parsed.success) {
    return { message: "Invalid data", errors: parsed.error.flatten().fieldErrors };
  }

  try {
    await ensureUser(userId);
    await prisma.expense.create({
      data: {
        userId,
        description: parsed.data.description,
        amount: parsed.data.amount,
        date: parsed.data.date,
        receiptUrl: parsed.data.receiptUrl,
      },
    });
    revalidatePath("/expenses");
    return { message: "Expense created", success: true };
  } catch (e) {
    return { message: "Failed to create expense" };
  }
}

export async function deleteExpense(id: string) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized" };
  if (!idSchema.safeParse(id).success) return { message: "Expense not found" };

  // Verify expense belongs to user
  const expense = await prisma.expense.findUnique({
    where: { id, userId },
  });

  if (!expense) {
    return { message: "Expense not found" };
  }

  try {
    await prisma.expense.delete({
      where: { id },
    });
    revalidatePath("/expenses");
    return { message: "Expense deleted", success: true };
  } catch (e) {
    return { message: "Failed to delete expense" };
  }
}
