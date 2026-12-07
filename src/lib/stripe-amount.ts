/**
 * Stripe takes amounts in the currency's smallest unit: cents for USD, but
 * whole yen for JPY. These currencies have no minor unit in Stripe.
 * https://docs.stripe.com/currencies#zero-decimal
 */
const ZERO_DECIMAL = new Set([
  "bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga",
  "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf",
]);

/** An invoice total, as stored (a Decimal or its string), in Stripe's smallest unit. */
export function toStripeAmount(total: { toString(): string } | number, currency: string): number {
  const value = Number(total.toString());
  return ZERO_DECIMAL.has(currency.toLowerCase()) ? Math.round(value) : Math.round(value * 100);
}
