/** Pure helpers for turning a Clerk user into our users row. */

/** The fields of a Clerk user we keep, in the shape both the webhook payload and the Backend API give. */
export interface ClerkUserFields {
  id: string;
  firstName: string | null;
  lastName: string | null;
  primaryEmailAddressId: string | null;
  emailAddresses: { id: string; emailAddress: string }[];
}

/** The primary email, or the first one; null for an account without email. */
export function primaryEmail(user: ClerkUserFields): string | null {
  const primary = user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId);
  return (primary ?? user.emailAddresses[0])?.emailAddress ?? null;
}

/** "Ada Lovelace", "Ada", or null: never "null null". */
export function displayName(user: Pick<ClerkUserFields, "firstName" | "lastName">): string | null {
  const name = [user.firstName, user.lastName].map((part) => part?.trim()).filter(Boolean).join(" ");
  return name || null;
}
