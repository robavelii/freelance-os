"use server";

import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getEnv } from "@/lib/env";
import { getStripe, isStripeConfigured } from "@/lib/stripe";
import { getAbsoluteUrl } from "@/lib/utils";

/**
 * Starts a subscription checkout for one of the app's plans.
 *
 * A server action is a public endpoint, so the price is checked against the
 * configured plans: a caller can't start a checkout for any other price.
 */
export async function createCheckoutSession(priceId: string) {
  const { userId, redirectToSignIn } = await auth();
  if (!userId) {
    return redirectToSignIn({ returnBackUrl: "/pricing" });
  }

  const env = getEnv();
  const plans = [env.STRIPE_PRICE_PRO, env.STRIPE_PRICE_AGENCY].filter(Boolean);
  if (!isStripeConfigured() || typeof priceId !== "string" || !plans.includes(priceId)) {
    throw new Error("This plan isn't available");
  }

  const session = await getStripe().checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: priceId, quantity: 1 }],
    client_reference_id: userId,
    metadata: { userId },
    success_url: getAbsoluteUrl("/dashboard?success=true"),
    cancel_url: getAbsoluteUrl("/pricing?canceled=true"),
  });

  if (!session.url) {
    throw new Error("Failed to create checkout session");
  }
  redirect(session.url);
}
