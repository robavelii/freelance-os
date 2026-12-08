"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

/**
 * Shown in place of a dashboard page whose server render failed (a database
 * or service outage, say). The sidebar stays, so the rest of the app works.
 * The digest matches the server log entry; the message itself is not shown,
 * because in production it is replaced with a generic one anyway.
 */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
      <h2 className="text-lg font-semibold">This page couldn&apos;t load</h2>
      <p className="text-sm text-muted-foreground">
        Something went wrong on our side. Your data is safe. Try again, and if it keeps happening, check back in a few
        minutes.
      </p>
      <Button onClick={reset}>Try again</Button>
      {error.digest && <p className="text-xs text-muted-foreground">Reference: {error.digest}</p>}
    </div>
  );
}
