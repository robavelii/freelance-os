import { z } from "zod";

/**
 * Shared input rules for server actions. A server action is a public
 * endpoint: anything a form sends can also be sent by hand, so every value is
 * checked here, not only in the browser.
 */

/** A record id from the client (Prisma cuids). */
export const id = z.string().trim().min(1).max(64);

/** Free text with a length cap; trims, and turns "" into undefined. */
export const text = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), z.string().trim().max(max).optional());

/** Required text with a length cap. */
export const requiredText = (max: number, message = "Required") => z.string().trim().min(1, message).max(max);

/** A money amount: finite, positive and below what the database column holds comfortably. */
export const money = z.coerce
  .number()
  .refine(Number.isFinite, "Must be a number")
  .positive("Must be more than 0")
  .max(100_000_000, "Too large");

/** A rate: like money, but 0 is allowed. */
export const rate = z.coerce.number().refine(Number.isFinite, "Must be a number").min(0, "Can't be negative").max(1_000_000, "Too large");

const ISO_CURRENCIES = new Set(Intl.supportedValuesOf("currency"));

/** An ISO 4217 currency code, upper-cased. */
export const currency = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => ISO_CURRENCIES.has(v), "Unknown currency code");

/** A calendar date or date-time string that parses. */
export const dateInput = z.coerce.date().refine((d) => !Number.isNaN(d.getTime()), "Invalid date");

/**
 * A logo as the settings page saves it: a PNG or JPEG data URL. Not an
 * arbitrary URL: the PDF renderer fetches the logo on the server, and PNG and
 * JPEG are the formats it can draw. 500 KB of image is about 683 KB of base64,
 * which keeps a settings save under the 1 MB server action body limit.
 */
export const logoDataUrl = z
  .string()
  .max(700_000, "Logo must be 500 KB or less")
  .regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/, "Logo must be a PNG or JPEG image");

/** An https link (receipts). */
export const httpsUrl = z.url({ protocol: /^https$/, error: "Must be an https:// link" }).max(2048);

/** Status changes an owner may make. VIEWED and OVERDUE are set by the system, PAID by payment or by hand. */
export const OWNER_STATUS_TRANSITIONS = {
  DRAFT: ["SENT", "VOID"],
  SENT: ["PAID", "VOID"],
  VIEWED: ["PAID", "VOID"],
  OVERDUE: ["PAID", "VOID"],
  PAID: [],
  VOID: [],
} as const satisfies Record<string, readonly string[]>;

export type InvoiceStatus = keyof typeof OWNER_STATUS_TRANSITIONS;

/** The statuses from which an owner may move an invoice to `to`. */
export function statusesAllowedBefore(to: InvoiceStatus): InvoiceStatus[] {
  return (Object.keys(OWNER_STATUS_TRANSITIONS) as InvoiceStatus[]).filter((from) =>
    (OWNER_STATUS_TRANSITIONS[from] as readonly string[]).includes(to)
  );
}
