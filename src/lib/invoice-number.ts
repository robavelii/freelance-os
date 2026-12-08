import { randomUUID } from "node:crypto";
import { prisma } from "./prisma";

export interface InvoiceNumberParts {
  prefix: string;
  year: number;
  sequence: number;
}

/**
 * Formats invoice number parts into a string with pattern {prefix}-{year}-{sequence}
 * Sequence is zero-padded to 4 digits
 */
export function formatInvoiceNumber(parts: InvoiceNumberParts): string {
  const paddedSequence = parts.sequence.toString().padStart(4, "0");
  return `${parts.prefix}-${parts.year}-${paddedSequence}`;
}

/**
 * Parses an invoice number string into its component parts
 * Expected format: {prefix}-{year}-{sequence}
 */
export function parseInvoiceNumber(invoiceNumber: string): InvoiceNumberParts {
  const pattern = /^(.+)-(\d{4})-(\d{4})$/;
  const match = invoiceNumber.match(pattern);

  if (!match) {
    throw new Error(
      `Invalid invoice number format: ${invoiceNumber}. Expected format: PREFIX-YYYY-NNNN`
    );
  }

  return {
    prefix: match[1],
    year: parseInt(match[2], 10),
    sequence: parseInt(match[3], 10),
  };
}

/**
 * Generates the next sequential invoice number for a user. The sequence
 * starts again at 0001 each (UTC) year.
 *
 * One statement claims the number: Postgres serializes concurrent upserts
 * on the (user_id, year) key, so two invoices created at the same moment
 * can't get the same sequence. The old read-then-write transaction could,
 * since two reads saw the same value before either write.
 */
export async function generateInvoiceNumber(
  userId: string,
  prefix: string = "INV"
): Promise<string> {
  const year = new Date().getUTCFullYear();

  const [row] = await prisma.$queryRaw<{ sequence: number }[]>`
    INSERT INTO invoice_sequences (id, user_id, year, sequence)
    VALUES (${randomUUID()}, ${userId}, ${year}, 1)
    ON CONFLICT (user_id, year)
    DO UPDATE SET sequence = invoice_sequences.sequence + 1
    RETURNING sequence`;

  return formatInvoiceNumber({ prefix, year, sequence: row.sequence });
}

/**
 * Gets the current sequence number for a user and year without incrementing
 */
export async function getCurrentSequence(
  userId: string,
  year: number
): Promise<number> {
  const sequence = await prisma.invoiceSequence.findUnique({
    where: {
      userId_year: {
        userId,
        year,
      },
    },
  });

  return sequence?.sequence ?? 0;
}
