import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { markOverdueInvoices } from "@/lib/overdue";

export const dynamic = "force-dynamic";

/**
 * Nightly job (see `crons` in vercel.json): stores OVERDUE on every sent
 * invoice past its due date. Vercel calls it with
 * `Authorization: Bearer $CRON_SECRET`; without that secret set, the route
 * refuses every call.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const ok =
    !!secret &&
    given.length === expected.length &&
    timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const marked = await markOverdueInvoices();
    return NextResponse.json({ marked });
  } catch (error) {
    console.error("overdue cron failed", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
