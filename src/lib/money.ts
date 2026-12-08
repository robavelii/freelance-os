/**
 * Money for display. Pure, so client components can import it too.
 *
 * Amounts arrive as Prisma `Decimal`s or as their string form (what crosses
 * from server to client components). Sums are done in the database or with
 * `Prisma.Decimal` on the server; nothing here adds amounts up.
 */

/** A sum in one currency, as a decimal string so it can cross to the client. */
export interface CurrencyTotal {
  currency: string;
  amount: string;
}

type Amount = number | string | { toString(): string };

/** `1234.5, "EUR"` -> `€1,234.50`. Falls back to `1,234.50 XYZ` for a code Intl rejects. */
export function formatMoney(amount: Amount, currency: string, options: { whole?: boolean } = {}): string {
  const value = typeof amount === "number" ? amount : Number(amount.toString());
  const digits = options.whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {};
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, ...digits }).format(value);
  } catch {
    return `${new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, ...digits }).format(value)} ${currency}`;
  }
}

/**
 * Several currencies' totals on one line: `$1,200.00 + €300.00`. Never adds
 * different currencies together. With no totals, zero in `fallbackCurrency`.
 */
export function formatTotals(totals: CurrencyTotal[], fallbackCurrency: string): string {
  if (totals.length === 0) {
    return formatMoney(0, fallbackCurrency);
  }
  return totals.map((t) => formatMoney(t.amount, t.currency)).join(" + ");
}

/** Puts `first` (the user's own currency) at the front, the rest by code. */
export function sortTotals<T extends { currency: string }>(totals: T[], first: string): T[] {
  return [...totals].sort((a, b) =>
    a.currency === first ? -1 : b.currency === first ? 1 : a.currency.localeCompare(b.currency)
  );
}
