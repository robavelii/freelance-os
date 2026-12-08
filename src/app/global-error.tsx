"use client";

/**
 * Last resort: shown when the root layout itself fails, so it renders its
 * own <html> and cannot rely on the app's providers or styles.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", colorScheme: "light dark", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div role="alert" style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 20, marginBottom: 8 }}>FreelanceOS couldn&apos;t load</h1>
          <p style={{ opacity: 0.8, marginBottom: 16 }}>Something went wrong on our side. Your data is safe.</p>
          <button onClick={reset} style={{ padding: "8px 16px", cursor: "pointer" }}>
            Try again
          </button>
          {error.digest && <p style={{ opacity: 0.7, fontSize: 12, marginTop: 16 }}>Reference: {error.digest}</p>}
        </div>
      </body>
    </html>
  );
}
