"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { id as idSchema, requiredText, text } from "@/lib/validation";

const clientSchema = z.object({
  name: requiredText(200, "Name is required"),
  email: z.preprocess((v) => (v === "" ? undefined : v), z.email("Invalid email").max(254).optional()),
  company: text(200),
  address: text(1000),
});

export async function getClients() {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  return await prisma.client.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
        _count: {
            select: { projects: true, invoices: true }
        }
    }
  });
}

export async function createClient(prevState: any, formData: FormData) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized" };

  const data = Object.fromEntries(formData.entries());
  const parsed = clientSchema.safeParse(data);

  if (!parsed.success) {
    return { message: "Invalid data", errors: parsed.error.flatten().fieldErrors };
  }

  try {
    await ensureUser(userId);
    await prisma.client.create({
      data: {
        ...parsed.data,
        userId,
      },
    });
    revalidatePath("/clients");
    return { message: "Client created", success: true };
  } catch (e) {
    return { message: "Failed to create client" };
  }
}

export async function getClientById(id: string) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  if (!idSchema.safeParse(id).success) return null;

  return await prisma.client.findUnique({
    where: { id, userId },
    include: {
      projects: { orderBy: { updatedAt: "desc" } },
      invoices: { orderBy: { issueDate: "desc" } },
    },
  });
}
