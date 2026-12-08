import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PaidStamp } from "@/components/paid-stamp";
import { Clock, FileText, Users, BarChart3, Receipt, ArrowRight } from "lucide-react";

const FEATURES = [
  {
    icon: Clock,
    title: "Time tracking",
    description:
      "Track hours per project with a timer that keeps running across reloads and devices, or enter them afterwards.",
  },
  {
    icon: FileText,
    title: "Invoice management",
    description:
      "Create, send, and track invoices. Generate PDF invoices and monitor payment status with overdue alerts.",
  },
  {
    icon: Users,
    title: "Client & project management",
    description:
      "Organize clients and projects in one place. Track project details, time entries, and invoices per client.",
  },
  {
    icon: BarChart3,
    title: "Dashboard analytics",
    description: "See what you've been paid each month, what's outstanding and what's overdue, per currency.",
  },
  {
    icon: Receipt,
    title: "Expense tracking",
    description: "Record business expenses with their receipts, and export them to CSV for your accountant.",
  },
];

/** Illustrative lines for the specimen invoice in the hero: labelled as a sample, not real figures. */
const SAMPLE_LINES = [
  { description: "Brand identity", qty: "24 h", amount: "$2,040.00" },
  { description: "Website build", qty: "32 h", amount: "$2,720.00" },
  { description: "Hosting setup", qty: "1", amount: "$150.00" },
];

const footerLink = "text-muted-foreground underline-offset-4 transition-colors duration-[var(--dur-micro)] hover:text-foreground hover:underline";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="text-lg font-semibold tracking-[var(--tracking-display)]">
            FreelanceOS
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
            <Link href="#features" className={`hidden px-3 text-sm sm:inline ${footerLink}`}>
              Features
            </Link>
            <Button asChild variant="ghost" size="sm" className="h-11 sm:h-8">
              <Link href="/dashboard">Log in</Link>
            </Button>
            <Button asChild size="sm" className="h-11 sm:h-8">
              <Link href="/dashboard">
                Get Started
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* The job, played as paperwork: the pitch on the left, the invoice it ends in on the desk. */}
        <section className="desk border-b">
          <div className="mx-auto grid max-w-6xl items-center gap-14 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[1fr_minmax(0,30rem)]">
            <div className="flex flex-col gap-6">
              <h1 className="text-4xl font-semibold tracking-[var(--tracking-display)] text-balance sm:text-5xl md:text-6xl">
                Manage your freelance business
              </h1>
              <p className="max-w-xl text-lg text-muted-foreground">
                Track time, create invoices, manage clients, and get paid faster. FreelanceOS is the all-in-one
                dashboard for independent professionals.
              </p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <Button asChild size="lg" className="h-12 px-8 text-base">
                  <Link href="/dashboard">Start Free</Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-12 px-8 text-base">
                  <Link href="#features">See Features</Link>
                </Button>
              </div>
            </div>

            <SpecimenInvoice />
          </div>
        </section>

        <section id="features" aria-labelledby="features-title" className="mx-auto w-full max-w-6xl scroll-mt-4 px-4 py-20 sm:px-6 md:py-28">
          <div className="grid gap-10 lg:grid-cols-[18rem_1fr] lg:gap-16">
            <div className="flex flex-col gap-3">
              <h2 id="features-title" className="text-3xl font-semibold tracking-[var(--tracking-display)]">
                From first hour to paid invoice
              </h2>
              <p className="text-muted-foreground">Five tools for independent professionals, kept in one place.</p>
            </div>
            <ul className="border-t">
              {FEATURES.map(({ icon: Icon, title, description }) => (
                <li key={title} className="grid gap-2 border-b py-6 sm:grid-cols-[16rem_1fr] sm:gap-8">
                  <h3 className="flex items-center gap-3 text-base font-semibold tracking-normal">
                    <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                    {title}
                  </h3>
                  <p className="text-muted-foreground">{description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="cta-title" className="border-t bg-paper-2">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-20 sm:px-6 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-3">
              <h2 id="cta-title" className="text-3xl font-semibold tracking-[var(--tracking-display)] sm:text-4xl">
                Ready to get paid on time?
              </h2>
              <p className="text-lg text-muted-foreground">
                Sign in, add your first client and send an invoice in a few minutes.
              </p>
            </div>
            <div className="flex flex-col gap-2 md:items-end">
              <Button asChild size="lg" className="h-12 px-8 text-base">
                <Link href="/dashboard">Get Started Now</Link>
              </Button>
              <p className="text-sm text-muted-foreground">Free to use. No credit card.</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-12 sm:px-6">
          <div className="grid gap-10 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <p className="font-semibold">FreelanceOS</p>
              <p className="text-sm text-muted-foreground">
                The all-in-one operating system for modern freelancers and independent professionals.
              </p>
            </div>
            <nav aria-labelledby="footer-product" className="flex flex-col gap-3 text-sm">
              <h2 id="footer-product" className="text-sm font-semibold tracking-normal">Product</h2>
              <ul className="flex flex-col gap-2">
                <li><Link href="#features" className={footerLink}>Features</Link></li>
                <li><Link href="/dashboard" className={footerLink}>Dashboard</Link></li>
              </ul>
            </nav>
          </div>

          <div className="flex flex-col items-start justify-between gap-4 border-t pt-6 sm:flex-row sm:items-center">
            <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} FreelanceOS</p>
            <div className="flex items-center gap-2">
              <Link href="https://x.com/robavelii" target="_blank" rel="noopener noreferrer" className={`inline-flex size-11 items-center justify-center ${footerLink}`}>
                <span className="sr-only">X</span>
                <svg aria-hidden="true" className="size-5" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h.004v.002L13.49 8.35l6.75 11.648h-1.923L11.5 12.876l-6.23 10.823H3.37l8.24-14.258L1.45 2.25h2.076L9.25 9.179 14.02 2.25h4.224Z" /></svg>
              </Link>
              <Link href="https://github.com/robavelii/freelance-os" target="_blank" rel="noopener noreferrer" className={`inline-flex size-11 items-center justify-center ${footerLink}`}>
                <span className="sr-only">GitHub</span>
                <svg aria-hidden="true" className="size-5" fill="currentColor" viewBox="0 0 24 24"><path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" /></svg>
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

/**
 * A sample invoice lying on the desk, with the timesheet it came from under it:
 * the product's end state, drawn in the same stock as the real public invoice.
 */
function SpecimenInvoice() {
  return (
    <figure className="relative mx-auto w-full max-w-md lg:max-w-none">
      {/* The timesheet underneath, turned a little off square. */}
      <div aria-hidden="true" className="stock absolute inset-x-6 -top-4 bottom-8 rotate-3 opacity-90" />
      <div className="stock relative flex -rotate-1 flex-col gap-6 p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-0.5 text-sm">
            <span className="text-xs text-muted-foreground">Bill to</span>
            <span className="font-semibold">Your client</span>
          </div>
          <div className="flex flex-col items-end gap-0.5">
            <span className="text-xs text-muted-foreground">Invoice</span>
            <span className="fig text-xl">INV-0042</span>
          </div>
        </div>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-ink-3 text-left">
              <th className="pb-2 text-xs font-medium text-muted-foreground">Description</th>
              <th className="pb-2 text-right text-xs font-medium text-muted-foreground">Qty</th>
              <th className="pb-2 text-right text-xs font-medium text-muted-foreground">Amount</th>
            </tr>
          </thead>
          <tbody>
            {SAMPLE_LINES.map((line) => (
              <tr key={line.description} className="border-b">
                <td className="py-2.5">{line.description}</td>
                <td className="fig py-2.5 text-right">{line.qty}</td>
                <td className="fig py-2.5 text-right">{line.amount}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={2} className="pt-3 text-right font-semibold">Total</th>
              <td className="fig pt-3 text-right text-lg">$4,910.00</td>
            </tr>
          </tfoot>
        </table>

        <div className="flex items-center justify-between gap-4">
          <span className="text-sm text-muted-foreground">Paid through the invoice link</span>
          <PaidStamp />
        </div>
      </div>
      <figcaption className="mt-6 text-center text-sm text-muted-foreground">
        A sample invoice, as your client sees it once it&apos;s paid.
      </figcaption>
    </figure>
  );
}
