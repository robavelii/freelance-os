import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { NextResponse, type NextRequest } from "next/server";
import { deleteUser, upsertUser } from "@/lib/users";

/**
 * Keeps the users table in step with Clerk. Subscribe the endpoint to
 * `user.created`, `user.updated` and `user.deleted`; the signing secret goes
 * in CLERK_WEBHOOK_SIGNING_SECRET, which verifyWebhook reads.
 */
export async function POST(request: NextRequest) {
  let event;
  try {
    event = await verifyWebhook(request);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "user.created":
      case "user.updated": {
        const u = event.data;
        await upsertUser({
          id: u.id,
          firstName: u.first_name,
          lastName: u.last_name,
          primaryEmailAddressId: u.primary_email_address_id,
          emailAddresses: u.email_addresses.map((e) => ({ id: e.id, emailAddress: e.email_address })),
        });
        break;
      }
      case "user.deleted":
        if (event.data.id) {
          await deleteUser(event.data.id);
        }
        break;
    }
  } catch (error) {
    // 500 so Svix retries: a dropped user.created would leave the user without a row.
    console.error("clerk webhook failed", event.type, error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
