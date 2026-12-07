import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";
import { toStripeAmount } from "@/lib/stripe-amount";

/** Invoices a payment may settle. PAID is already settled; DRAFT and VOID never are. */
const PAYABLE = ["SENT", "VIEWED", "OVERDUE"] as const;

/**
 * Stripe webhook: marks an invoice PAID once its Checkout payment has cleared.
 *
 * Stripe retries a delivery until it gets a 2xx, and may deliver an event
 * more than once, so:
 * - an event that can never succeed (not ours, wrong amount) answers 200 and is logged;
 * - a database failure answers 500, so Stripe tries again;
 * - marking an invoice paid is one conditional update, so a repeat does nothing.
 */
export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!isStripeConfigured() || !webhookSecret) {
    console.error("Stripe webhook received but Stripe or STRIPE_WEBHOOK_SECRET is not configured");
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, webhookSecret);
  } catch (err) {
    console.error("Stripe webhook signature verification failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // `completed` with payment_status "paid" for cards; `async_payment_succeeded`
  // later for methods that clear after checkout (bank debits).
  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") {
    return NextResponse.json({ received: true });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  if (session.mode !== "payment" || session.payment_status !== "paid") {
    return NextResponse.json({ received: true });
  }

  const invoiceId = session.metadata?.invoiceId;
  if (!invoiceId) {
    console.warn(`Stripe session ${session.id} has no invoiceId; ignored`);
    return NextResponse.json({ received: true });
  }

  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      select: { id: true, status: true, totalAmount: true, currency: true },
    });
    if (!invoice) {
      console.warn(`Stripe session ${session.id} names unknown invoice ${invoiceId}; ignored`);
      return NextResponse.json({ received: true });
    }

    const currency = invoice.currency.toLowerCase();
    const expected = toStripeAmount(invoice.totalAmount, currency);
    if (session.currency !== currency || session.amount_total !== expected) {
      console.error(
        `Stripe session ${session.id} paid ${session.amount_total} ${session.currency} for invoice ${invoice.id}, ` +
          `which is ${expected} ${currency}; not marked paid, needs a manual look`
      );
      return NextResponse.json({ received: true });
    }

    const { count } = await prisma.invoice.updateMany({
      where: { id: invoice.id, status: { in: [...PAYABLE] } },
      data: { status: "PAID", paidAt: new Date(), paymentMethod: "stripe", stripeSessionId: session.id },
    });

    if (count === 0 && invoice.status !== "PAID") {
      // Paid after it was voided (or put back to draft): the money arrived,
      // the invoice wasn't changed. The owner should refund or un-void it.
      console.error(`Stripe session ${session.id} paid invoice ${invoice.id}, which is ${invoice.status}; not marked paid`);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error(`Error processing Stripe event ${event.id}:`, error);
    // 500 so Stripe delivers it again: dropping it would lose the payment.
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
