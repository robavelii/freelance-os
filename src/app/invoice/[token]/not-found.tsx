import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * Not Found page for invalid invoice tokens
 */
export default function InvoiceNotFound() {
  return (
    <div className="desk flex min-h-screen items-center justify-center px-4 py-8">
      <main className="stock flex w-full max-w-md flex-col items-center gap-4 p-8 text-center">
        <h1 className="text-2xl">Invoice Not Found</h1>
        <p className="text-muted-foreground">
          The invoice you&apos;re looking for doesn&apos;t exist or the link may have expired.
        </p>
        <p className="text-sm text-muted-foreground">
          If you believe this is an error, please contact the sender for a new link.
        </p>
        <Button asChild variant="outline" className="mt-2">
          <Link href="/">Go to Homepage</Link>
        </Button>
      </main>
    </div>
  );
}
