"use server";

import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { generateInvoiceNumber } from "@/lib/invoice-number";
import { getUserSettings } from "@/lib/settings";
import { sendInvoiceEmail } from "@/lib/email/send-invoice";
import { Prisma } from "@/lib/prisma/generated/client";
import { pageArgs, parsePage } from "@/lib/pagination";
import { effectiveStatusWhere, startOfUtcDay, type InvoiceStatus } from "@/lib/invoice-status";
import { dateInput, id as idSchema, money, requiredText, statusesAllowedBefore, text } from "@/lib/validation";

const invoiceItemSchema = z.object({
  description: requiredText(500, "Description is required"),
  quantity: money,
  price: money,
});

const invoiceSchema = z.object({
  clientId: idSchema,
  dueDate: dateInput,
  items: z.array(invoiceItemSchema).min(1, "At least one item is required").max(100, "At most 100 items"),
});

const invoiceStatus = z.enum(["DRAFT", "SENT", "VIEWED", "PAID", "OVERDUE", "VOID"]);

const sendOptionsSchema = z
  .object({ subject: text(200), message: text(5000) })
  .optional();

export async function getInvoices(statusFilter?: InvoiceStatus | "ALL", page = 1) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  // Filter by the status shown, which counts a sent invoice past its due
  // date as overdue. Nothing is written here: the nightly cron
  // (/api/cron/overdue) stores OVERDUE.
  const filter = statusFilter && statusFilter !== "ALL" && invoiceStatus.safeParse(statusFilter).success
    ? effectiveStatusWhere(statusFilter, startOfUtcDay())
    : {};

  const where = { userId, ...filter };
  const [invoices, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      include: {
        client: true,
        _count: { select: { items: true } },
      },
      // id breaks ties, so a page boundary never repeats or skips a row.
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...pageArgs(parsePage(String(page))),
    }),
    prisma.invoice.count({ where }),
  ]);
  return { invoices, total };
}

export async function getInvoice(id: string) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");
  if (!idSchema.safeParse(id).success) return null;

  return await prisma.invoice.findUnique({
    where: { id, userId },
    include: {
      client: true,
      // Insertion order: item ids are cuids, which sort by creation time.
      items: { orderBy: { id: "asc" } },
    },
  });
}

/**
 * Reads and checks the invoice form (create and edit share it): the client
 * must be the user's, amounts are computed with Decimal.
 */
async function parseInvoiceForm(userId: string, formData: FormData) {
  const data: Record<string, unknown> = {};
  const rawItems: Record<string, FormDataEntryValue>[] = [];

  formData.forEach((value, key) => {
    if (key.startsWith("items[")) {
      const match = key.match(/^items\[(\d{1,3})\]\.(description|quantity|price)$/);
      if (match) {
        const index = parseInt(match[1]);
        rawItems[index] ??= {};
        rawItems[index][match[2]] = value;
      }
    } else {
      data[key] = value;
    }
  });

  // Drop holes left by skipped indexes, so items[500] can't make a 500-slot array of undefined.
  data.items = rawItems.filter(Boolean);

  const parsed = invoiceSchema.safeParse(data);
  if (!parsed.success) {
    return { error: { message: "Invalid data", errors: parsed.error.flatten().fieldErrors } } as const;
  }

  const client = await prisma.client.findUnique({
    where: { id: parsed.data.clientId, userId },
    select: { id: true },
  });
  if (!client) {
    return { error: { message: "Invalid client" } } as const;
  }

  // Decimal arithmetic, not floats: 0.1 * 3 must be 0.30, not 0.30000000000000004.
  const items = parsed.data.items.map((item) => {
    const quantity = new Prisma.Decimal(item.quantity);
    const price = new Prisma.Decimal(item.price);
    return {
      description: item.description,
      quantity,
      price,
      amount: quantity.mul(price).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
    };
  });
  const totalAmount = items.reduce((sum, item) => sum.plus(item.amount), new Prisma.Decimal(0));
  if (totalAmount.greaterThan(1_000_000_000)) {
    return { error: { message: "Invoice total is too large" } } as const;
  }

  return { data: { clientId: client.id, dueDate: parsed.data.dueDate, items, totalAmount } } as const;
}

export async function createInvoice(prevState: unknown, formData: FormData) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized" };

  const form = await parseInvoiceForm(userId, formData);
  if (form.error) return form.error;
  const { clientId, dueDate, items, totalAmount } = form.data;

  try {
    // Get user settings for invoice prefix and currency
    const settings = await getUserSettings(userId);

    // The number is unique per user. A clash means an older number was
    // issued outside the sequence; the next try takes the next number.
    for (let attempt = 1; ; attempt++) {
      const invoiceNumber = await generateInvoiceNumber(userId, settings.invoicePrefix);
      try {
        await prisma.invoice.create({
          data: {
            userId,
            clientId,
            invoiceNumber,
            status: "DRAFT",
            dueDate,
            totalAmount,
            currency: settings.currency,
            items: { create: items },
          },
        });
        break;
      } catch (e) {
        const clash = e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
        if (!clash || attempt === 5) throw e;
      }
    }
    revalidatePath("/invoices");
    return { message: "Invoice created", success: true };
  } catch (e) {
    console.error(e);
    return { message: "Failed to create invoice" };
  }
}

export type { InvoiceStatus } from "@/lib/invoice-status";

export async function updateInvoiceStatus(
  id: string, 
  status: InvoiceStatus,
  paymentMethod?: "stripe" | "manual"
) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized" };

  if (
    !idSchema.safeParse(id).success ||
    !invoiceStatus.safeParse(status).success ||
    (paymentMethod !== undefined && paymentMethod !== "stripe" && paymentMethod !== "manual")
  ) {
    return { message: "Invalid data" };
  }

  // Verify invoice belongs to user
  const invoice = await prisma.invoice.findUnique({
    where: { id, userId },
  });

  if (!invoice) {
    return { message: "Invoice not found" };
  }

  // Only forward moves an owner may make (no PAID -> DRAFT, nothing out of VOID).
  const allowedFrom = statusesAllowedBefore(status);
  if (!allowedFrom.includes(invoice.status)) {
    return { message: `An invoice that is ${invoice.status.toLowerCase()} can't be marked ${status.toLowerCase()}` };
  }

  try {
    // Build update data with appropriate timestamps based on status
    const updateData: {
      status: InvoiceStatus;
      sentAt?: Date;
      viewedAt?: Date;
      paidAt?: Date;
      paymentMethod?: string;
    } = { status };

    const now = new Date();

    // Set timestamps based on status transition 
    switch (status) {
      case "SENT":
        updateData.sentAt = now;
        break;
      case "VIEWED":
        updateData.viewedAt = now;
        break;
      case "PAID":
        updateData.paidAt = now;
        if (paymentMethod) {
          updateData.paymentMethod = paymentMethod;
        }
        break;
    }

    // Conditional on the status just checked, so a payment landing meanwhile isn't overwritten.
    const { count } = await prisma.invoice.updateMany({
      where: { id, userId, status: { in: allowedFrom } },
      data: updateData,
    });
    if (count === 0) {
      return { message: "The invoice changed meanwhile; reload and try again" };
    }
    revalidatePath("/invoices");
    return { message: "Invoice status updated", success: true };
  } catch (e) {
    console.error(e);
    return { message: "Failed to update invoice" };
  }
}

/**
 * Replaces a draft's client, due date and items. Only drafts: once sent, the
 * client has seen it, so it is voided and reissued instead.
 */
export async function updateInvoice(id: string, formData: FormData) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized" };
  if (!idSchema.safeParse(id).success) return { message: "Invoice not found" };

  const form = await parseInvoiceForm(userId, formData);
  if (form.error) return form.error;
  const { clientId, dueDate, items, totalAmount } = form.data;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      // Conditional on DRAFT inside the transaction, so a send meanwhile wins.
      const { count } = await tx.invoice.updateMany({
        where: { id, userId, status: "DRAFT" },
        data: { clientId, dueDate, totalAmount },
      });
      if (count === 0) return false;
      await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
      await tx.invoiceItem.createMany({ data: items.map((item) => ({ ...item, invoiceId: id })) });
      return true;
    });
    if (!updated) {
      return { message: "Only draft invoices can be edited. Void this one and create a new invoice instead." };
    }
  } catch (e) {
    console.error(e);
    return { message: "Failed to update invoice" };
  }

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  return { message: "Invoice updated", success: true };
}

/** Deletes a draft. Sent invoices are records: void them instead. */
export async function deleteInvoice(id: string) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized" };
  if (!idSchema.safeParse(id).success) return { message: "Invoice not found" };

  const { count } = await prisma.invoice.deleteMany({ where: { id, userId, status: "DRAFT" } });
  if (count === 0) {
    return { message: "Only draft invoices can be deleted. Void a sent invoice instead." };
  }
  revalidatePath("/invoices");
  return { message: "Invoice deleted", success: true };
}

/**
 * Send invoice via email
 * 
 */
/** Sending limits: email goes to addresses the user typed in, so it must not become a way to spam. */
const RESEND_COOLDOWN_MS = 60 * 1000;
const SENDS_PER_HOUR = 30;

export async function sendInvoice(
  invoiceId: string,
  options?: { subject?: string; message?: string }
) {
  const { userId } = await auth();
  if (!userId) return { message: "Unauthorized", success: false };

  const parsedOptions = sendOptionsSchema.safeParse(options);
  if (!idSchema.safeParse(invoiceId).success || !parsedOptions.success) {
    return { message: "Invalid data", success: false };
  }
  options = parsedOptions.data;

  // Fetch invoice to get client email
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId, userId },
    include: { client: true },
  });

  if (!invoice) {
    return { message: "Invoice not found", success: false };
  }

  if (!invoice.client.email) {
    return { message: "Client does not have an email address", success: false };
  }

  // Claim the send before calling the provider, in one conditional update:
  // of two requests at the same moment only one gets count 1. Checking
  // sentAt first and writing it after the send would let both through.
  const now = new Date();
  const previousSentAt = invoice.sentAt;
  const claim = await prisma.invoice.updateMany({
    where: {
      id: invoiceId,
      userId,
      OR: [{ sentAt: null }, { sentAt: { lt: new Date(now.getTime() - RESEND_COOLDOWN_MS) } }],
    },
    data: { sentAt: now },
  });
  if (claim.count !== 1) {
    return { message: "This invoice was just sent. Wait a minute before sending it again.", success: false };
  }
  const release = () =>
    prisma.invoice.updateMany({ where: { id: invoiceId, userId, sentAt: now }, data: { sentAt: previousSentAt } });

  // Counted after claiming, so concurrent claims all see each other: the
  // limit can refuse one too many under a race, never allow one too many.
  const sentLastHour = await prisma.invoice.count({
    where: { userId, sentAt: { gt: new Date(now.getTime() - 60 * 60 * 1000) } },
  });
  if (sentLastHour > SENDS_PER_HOUR) {
    await release();
    return { message: `You can send up to ${SENDS_PER_HOUR} invoices an hour. Try again later.`, success: false };
  }

  // Send the email
  const result = await sendInvoiceEmail({
    invoiceId,
    userId,
    to: invoice.client.email,
    subject: options?.subject,
    message: options?.message,
  });

  if (result.success) {
    revalidatePath("/invoices");
    return { message: "Invoice sent successfully", success: true };
  }

  // Not sent: give the slot back so the user can retry straight away.
  await release();
  return { message: result.error || "Failed to send invoice", success: false };
}
