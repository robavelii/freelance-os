import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { toStripeAmount } from "@/lib/stripe-amount";
import { getAbsoluteUrl } from "@/lib/utils";

/** Invoices a client can still pay. */
const PAYABLE = ["SENT", "VIEWED", "OVERDUE"] as const;

/**
 * Starts a Stripe Checkout for the invoice behind a public token.
 *
 * Called from the public invoice page, so it has no session: the unguessable
 * token is what authorizes it, as it does for the page itself. Keyed by the
 * token rather than the invoice id, so knowing an id is not enough.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  if (!isStripeConfigured()) {
    return NextResponse.json({ error: "Online payment is not available for this invoice" }, { status: 503 });
  }

  const { token } = await params;
  const invoice = token
    ? await prisma.invoice.findFirst({
        where: { publicToken: token, status: { in: [...PAYABLE] } },
        include: { client: true, items: true },
      })
    : null;

  if (!invoice) {
    // Same answer for a wrong token, a draft, a paid and a void invoice.
    return NextResponse.json({ error: "This invoice can't be paid online" }, { status: 404 });
  }

  const currency = invoice.currency.toLowerCase();
  const amount = toStripeAmount(invoice.totalAmount, currency);
  if (amount <= 0) {
    return NextResponse.json({ error: "This invoice can't be paid online" }, { status: 400 });
  }

  try {
    const stripe = getStripe();

    // Reuse a checkout that is still open for the same amount, so a double
    // click or a second tab doesn't start a second payment.
    if (invoice.stripeSessionId) {
      const existing = await stripe.checkout.sessions.retrieve(invoice.stripeSessionId).catch(() => null);
      if (existing?.status === "open" && existing.amount_total === amount && existing.currency === currency && existing.url) {
        return NextResponse.json({ url: existing.url });
      }
    }

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency,
            product_data: {
              name: `Invoice ${invoice.invoiceNumber}`,
              description: invoice.items.map((item) => item.description).join(", ").substring(0, 500) || undefined,
            },
            unit_amount: amount,
          },
          quantity: 1,
        },
      ],
      customer_email: invoice.client.email || undefined,
      client_reference_id: invoice.id,
      metadata: { invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber },
      payment_intent_data: { metadata: { invoiceId: invoice.id } },
      success_url: getAbsoluteUrl(`/invoice/${invoice.publicToken}?payment=success`),
      cancel_url: getAbsoluteUrl(`/invoice/${invoice.publicToken}?payment=cancelled`),
    });

    await prisma.invoice.update({
      where: { id: invoice.id },
      data: { stripeSessionId: session.id },
    });

    return NextResponse.json({ url: session.url });
  } catch (error) {
    // Log the detail; never send Stripe's message to the browser.
    console.error("Error creating checkout session:", error);
    return NextResponse.json({ error: "Couldn't start the payment. Please try again." }, { status: 502 });
  }
}
