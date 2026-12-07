import "server-only";

import Stripe from "stripe";
import { features, getEnv } from "@/lib/env";

/** True when Stripe's secret key, publishable key and webhook secret are all set. */
export function isStripeConfigured(): boolean {
  return features().stripe;
}

let client: Stripe | undefined;

/** The Stripe client. Throws if Stripe is not configured: callers check `isStripeConfigured()` first. */
export function getStripe(): Stripe {
  if (!client) {
    const key = getEnv().STRIPE_SECRET_KEY;
    if (!key || !isStripeConfigured()) {
      throw new Error("Stripe is not configured");
    }
    client = new Stripe(key, { apiVersion: "2025-11-17.clover", typescript: true });
  }
  return client;
}
