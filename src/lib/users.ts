import "server-only";

import { clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { displayName, primaryEmail, type ClerkUserFields } from "@/lib/clerk-user";

/** Creates or refreshes our row for a Clerk user. Business settings are ours and left alone. */
export async function upsertUser(user: ClerkUserFields) {
  const data = { email: primaryEmail(user), name: displayName(user) };
  await prisma.user.upsert({
    where: { id: user.id },
    create: { id: user.id, ...data },
    update: data,
  });
}

/** Removes a deleted Clerk user and, by cascade, everything they own. */
export async function deleteUser(id: string) {
  await prisma.user.deleteMany({ where: { id } });
}

/**
 * Makes sure the signed-in user has a row before something is written that
 * points to it. The `user.created` webhook normally made it already; this
 * covers a webhook that is late or not set up. One primary-key read when the
 * row exists.
 */
export async function ensureUser(userId: string) {
  const exists = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (exists) return;
  const client = await clerkClient();
  await upsertUser(await client.users.getUser(userId));
}
