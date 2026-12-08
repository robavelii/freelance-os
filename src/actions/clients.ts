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

export async function createClient(prevState: unknown, formData: FormData) {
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

export async function updateClient(id: string, formData: FormData) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized" };
  if (!idSchema.safeParse(id).success) return { message: "Client not found" };

  const parsed = clientSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) {
    return { message: parsed.error.issues[0]?.message ?? "Invalid data" };
  }

  // Empty optional fields clear the stored value.
  const { name, email = null, company = null, address = null } = parsed.data;
  const { count } = await prisma.client.updateMany({
    where: { id, userId },
    data: { name, email, company, address },
  });
  if (count === 0) return { message: "Client not found" };

  revalidatePath("/clients");
  revalidatePath(`/clients/${id}`);
  return { message: "Client updated", success: true };
}

/**
 * Deletes a client with its projects and their time entries. A client with
 * invoices is refused: invoices are financial records, and the database
 * would refuse it too (invoices.client_id is ON DELETE RESTRICT).
 */
export async function deleteClient(id: string) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized" };
  if (!idSchema.safeParse(id).success) return { message: "Client not found" };

  const client = await prisma.client.findUnique({
    where: { id, userId },
    select: { _count: { select: { invoices: true } } },
  });
  if (!client) return { message: "Client not found" };
  if (client._count.invoices > 0) {
    const n = client._count.invoices;
    return { message: `This client has ${n} invoice${n === 1 ? "" : "s"}, so it can't be deleted. Invoices are kept as records.` };
  }

  try {
    await prisma.client.deleteMany({ where: { id, userId } });
  } catch (e) {
    // An invoice created meanwhile: the foreign key refuses the delete.
    console.error(e);
    return { message: "This client has invoices now, so it can't be deleted." };
  }
  revalidatePath("/clients");
  return { message: "Client deleted", success: true };
}
