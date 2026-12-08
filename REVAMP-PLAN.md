# FreelanceOS: improvement and revamp plan

Drafted 2026-12-07 from a full read of the codebase (last change: 2025-12-09).
Paths are relative to the repo root. One PR per phase step, CI green before merge.

## Where it stands

FreelanceOS covers the right ground for a solo freelancer: clients, projects, a timer,
invoices with PDF, email and Stripe payment, expenses, a dashboard and AI insights. The
shape is good. Underneath it has three kinds of problem, in this order of urgency:

1. **Security holes a stranger could use today.** A public server action can change any
   user's invoices, the payment route has no auth, and the Stripe webhook can lose a payment.
2. **Numbers that are wrong.** Insights revenue is always `NaN`, invoice numbers can repeat,
   totals mix currencies, and the dashboard's labels count the wrong things.
3. **A product that overclaims and looks generated.** "Trusted by 10,000+ freelancers", mock
   AI insights shown as live, a pricing page that enforces nothing, and a glass-and-gradient
   style that reads as AI-made.

So the order is: make it safe, make it correct, make it honest, then redesign it. A redesign
on top of wrong numbers would only make the wrong numbers look more convincing.

## Phase 0: safety (do first, small PRs)

| # | Fix | Where |
|---|---|---|
| 0.1 | Stop exporting `checkOverdueInvoices(userId)` and `calculateDaysOverdue` from a `"use server"` file. Every export there is a public endpoint; this one lets anyone flip another user's invoices to OVERDUE. Move them to `lib/`, take the user from `auth()`. Same for `markInvoiceAsViewed`. | `src/actions/invoices.ts:261,268`, `src/actions/public-invoice.ts` |
| 0.2 | Checkout: key it by `publicToken`, not the invoice id; allow only SENT, VIEWED or OVERDUE; reuse an open Stripe session; stop returning raw Stripe errors. | `src/app/api/invoices/[id]/checkout/route.ts` |
| 0.3 | Stripe webhook: check `payment_status === "paid"` and that amount and currency match; make it idempotent; never mark a VOID invoice paid; return 500 on a DB failure so Stripe retries; don't echo the verification error. | `src/app/api/webhooks/stripe/route.ts` |
| 0.4 | Protect `/insights` and move `middleware.ts` to `proxy.ts` (Next 16). | `src/middleware.ts` |
| 0.5 | Public invoice page: hide DRAFT and VOID invoices, stop showing the owner's account email, add `noindex`. | `src/app/invoice/[token]/page.tsx` |
| 0.6 | Validate inputs with zod at every action: status transitions (no PAID → DRAFT), `endTime > startTime`, non-negative rates, ISO 4217 currency codes, `https:` logo and receipt URLs (react-pdf fetches the logo server-side), and CSV formula injection. | `src/actions/*`, `src/lib/export/csv.ts` |
| 0.7 | Rate limits on sending invoices and on AI insights (Upstash or a DB counter). | `sendInvoice`, `insights/page.tsx` |
| 0.8 | Update `next` to the latest 16.x (16.0.7 predates the December 2025 RSC security fixes) and refresh the other pins. | `package.json` |
| 0.9 | Fail at boot on missing env vars (one `env.ts` with zod) instead of falling back to `sk_test_mock`, `re_123456789` or localhost URLs. | `src/lib/*` |
| 0.10 | Add `error.tsx`, `global-error.tsx` and `loading.tsx` to the dashboard group, so one failed query shows a message instead of "Application error". This is what produced the crash on 2026-12-07. | `src/app/(dashboard)/` |

## Phase 1: correct numbers

| # | Fix | Where |
|---|---|---|
| 1.1 | Insights revenue sums `curr.total`; the field is `amount`. Revenue is always `NaN`, and the AI is fed `NaN`. | `insights/page.tsx:20,57` |
| 1.2 | Invoice numbers: one atomic `upsert … { increment: 1 }` plus `@@unique([userId, invoiceNumber])`, so two requests can't get the same number. | `src/lib/invoice-number.ts`, schema |
| 1.3 | Money: store integer minor units (or keep `Decimal` and do the math in `Prisma.Decimal`), never JS floats. Group every total by currency and stop hardcoding `$`. | schema, `invoices.ts:132`, every page |
| 1.4 | Sum in the database (`aggregate`, `groupBy`) instead of loading every time entry and invoice into memory. Run the dashboard queries in parallel. Stop updating overdue invoices inside read paths; use a daily Vercel cron. | `actions/dashboard.ts`, `lib/analytics.ts`, `invoices/page.tsx` |
| 1.5 | Indexes on `userId`, `clientId`, `projectId`, `status`, `dueDate`, `paidAt`. Deleting a client must not delete its invoices: restrict, or archive the client. | `prisma/schema.prisma` |
| 1.6 | Users: create them from a Clerk webhook (`user.created`, `user.deleted`), not lazily in `getClients` and `getSettings`, which crashes when a user has no email and saves the name "null null". | `actions/clients.ts:21`, `actions/settings.ts:39` |
| 1.7 | Dates: store due dates as dates, format them in the user's timezone, keep one `daysOverdue`, and show durations past 24 h correctly. | `lib/analytics.ts`, `dashboard/page.tsx` |
| 1.8 | Use the `paymentTermsDays` setting (the dialog hardcodes 30). "Active projects" should exclude archived ones, and "billable hours" should count billable time only. | `invoice-dialog.tsx:45`, `actions/dashboard.ts` |
| 1.9 | Run `prisma migrate deploy` on deploy (a Vercel build step or a GitHub Action), give the unnamed migration a name, and backfill `public_token`. | `package.json`, `prisma/migrations` |
| 1.10 | Prisma pool for serverless: a pooled URL (Neon or Supabase pooler) and `max: 1–3`, cached on `global` in production too. | `src/lib/prisma.ts` |

## Phase 2: honest product, missing pieces

- **Remove what isn't true:** "Trusted by 10,000+ Freelancers", the "Acme Corp" logos, the mock insights shown as "Live Analysis", "Chart generation coming soon", and the footer links to `#`.
- **AI insights: decide.** Either rebuild it on `@google/genai` (`gemini-pro` is retired) with real numbers and an honest empty state, or remove it until it earns its place.
- **Pricing: decide.** Either enforce the limits and record subscriptions (the webhook drops them today), or make the app free and remove the pricing page.
- **Missing CRUD:** edit and delete for clients; an invoice detail page with edit, void and delete (`deleteInvoice` exists but is unused); confirmation before deleting an expense; real totals on the client page (it shows `$0.00`).
- **Timer on the server:** a running timer is a `TimeEntry` with `endTime = null`, so it survives a reload and works on a second device.
- **One email path:** Resend or SMTP, chosen by `EMAIL_PROVIDER` (today SMTP is ignored).
- **Pagination** on the invoices, expenses and time-entry lists.

## Phase 3: redesign with Hallmark

[Hallmark](https://github.com/Nutlope/hallmark) (MIT, Together AI) is a Claude Code skill that designs against the tells of AI-made pages and lints the result in a real browser. It has an **app screens** mode for dashboards, settings and tools, reads the project's Tailwind setup, and its redesign mode keeps content and wiring: `sloplint --before` records every link, field, handler and heading, and `sloplint --kept` fails the redesign if one went missing.

**What it will replace.** Today's look is stock shadcn on Geist with an emerald primary, plus the patterns that read as generated: `.glass-card` and `.text-gradient` (primary to purple) on every card, 10%-opacity oversized icons, purple/blue/green accents in one row, a radial glow hero, a gradient headline, a "POPULAR" ribbon, and charts in five near-identical greens. The public invoice page bypasses the tokens with raw `bg-gray-*` and `bg-blue-500`.

**Steps:**

1. **Install:** `npx skills add nutlope/hallmark` in this repo (or `-g` for every project). For the browser checks: `npm i -g puppeteer-core` and Chrome (already installed here).
2. **Audit first, change nothing:** `/hallmark audit ./src/app` against the running dev server, to record the baseline.
3. **Pick the material:** Hallmark deals three themes that fit. A finance tool suits a quiet, legible theme; its **Dusk** example is a bank-reconciliation product. Then say `lock the system`, which writes a `design.md` so every screen shares one system.
4. **Redesign in this order**, one PR each, `/hallmark redesign <route>` with the dev server running:
   1. The app shell: sidebar, header, a real breadcrumb (today it always says "Dashboard" and links to `#`).
   2. The dashboard: figures that say what they count, one chart palette, colour plus label for status.
   3. Lists and forms: clients, projects, invoices, expenses, timer; with empty states and loading skeletons.
   4. The public invoice page and the PDF: what your clients see, so it carries the most trust.
   5. The landing and pricing pages, last: after Phase 2 has decided what they say.
5. **Gate every PR** on `sloplint --render` (eight widths) and `sloplint --kept`, plus the Floor: contrast, focus states, reduced motion, phone layout. Label the six icon-only buttons and stop showing status by colour alone.

Hallmark's own rule fits here too: in an existing project it names the files it will touch first, and it never deletes a route or a component tree without a file-level plan you approved.

## Phase 4: tests and tooling

Surveyed 2026-12-08, after Phases 0–3 merged. Where it stands:

- 14 test files (80 cases, fast-check). **9 re-implement what they test** and import nothing from `src`: analytics, email, invoice-number, invoice-status, pdf, public-view, settings, stripe, time-tracking. Only clerk-user, csv, invoice-dates-money, pagination and validation test real code.
- **No tests** for the 7 server-action files or the 8 API routes (both webhooks, checkout, cron, PDF, 3 exports).
- **No CI** beyond Vercel's build and GitGuardian: lint, types and tests never run on a PR.
- ESLint: 6 errors, 23 warnings (17 unused vars, 4 `any`, 4 react-hooks, 2 img/alt).
- Leftovers: `GlobalLoader` (unused), `calculateDueDate` in `lib/settings.ts` (unused outside a test), `InvoiceStatus` defined in both `lib/invoice-status.ts` and `lib/validation.ts`, and copied again in 4 tests.

Five stacked PRs, CI first so everything after it is checked:

| PR | What | Done when |
|---|---|---|
| 4.1 CI | GitHub Actions on every PR and push to main: `npm ci`, `prisma generate`, lint, `tsc --noEmit`, vitest, build (placeholder Clerk keys). Fix the 6 lint errors so it starts green. Add a `typecheck` script. | Workflow green on its own PR |
| 4.2 Real unit tests | Rewrite the 9 copied tests against the real modules. Where the logic only lives inside an action or route (payment amount check, duration, invoice numbering), extract a pure function first and test that. Drop cases with no real counterpart. | No test file defines its own copy of app types or logic |
| 4.3 Actions and routes | A second vitest project that runs against a real Postgres (service container in CI, `prisma migrate deploy`), mocking only Clerk's `auth()`. Cover: ownership on every action (user B cannot read, change or delete user A's records); invoice status transitions; Stripe webhook (bad signature, amount or currency mismatch, replayed event); Clerk webhook (signature, create, update, delete); cron secret; exports and PDF scoped to the owner; checkout refuses paid and void invoices. | Every action and route has at least one auth/ownership test |
| 4.4 Cleanup | Remove dead code, the 4 `any`s and 17 unused vars; one `InvoiceStatus`; fix the react-hooks warnings; check deps (`@types/*` in dev). Then run lint with `--max-warnings 0` in CI. | Lint 0 errors, 0 warnings |
| 4.5 End-to-end smoke | Playwright with `@clerk/testing`: sign in, create client, project and invoice, send, open the public link, pay with a Stripe test card, see Paid. Runs locally against a dev DB; in CI on demand and nightly, not per PR. | Passes locally and in one CI run |

Not in Phase 4, but before real users: move production from the Clerk development instance to a production instance.

## Decisions for you

1. **Pricing:** keep paid tiers (then Phase 2 enforces them) or make it free?
2. **AI insights:** rebuild on real data or remove for now?
3. **Money:** integer minor units (safest, needs a migration) or `Decimal` math?
4. **Theme:** let Hallmark deal three and pick, or start from Dusk?

## Rough size

| Phase | PRs | Effort |
|---|---|---|
| 0 Safety | 4–6 | 1–2 days |
| 1 Correct numbers | 4–5 | 2–3 days |
| 2 Honest product | 3–5 | 2–4 days, depends on decisions 1–2 |
| 3 Redesign | 5 | 3–5 days |
| 4 Tests and tooling | 5 | 2–3 days |
