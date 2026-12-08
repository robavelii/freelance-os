import "server-only";

import { z } from "zod";

/**
 * Server environment, checked once.
 *
 * The core (database and Clerk) must be present: without it nothing works,
 * so `instrumentation.ts` fails the server at boot with one clear message
 * instead of a crash on the first request. Each optional feature (Stripe,
 * email, AI) is on only when all of its variables are set; a half-configured
 * feature is turned off with a warning, never run with a placeholder key.
 */
const blank = (value: unknown) => (value === "" ? undefined : value);
const optional = z.preprocess(blank, z.string().optional());

const schema = z.object({
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "must be a postgres:// URL"),
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().startsWith("pk_"),
  CLERK_SECRET_KEY: z.string().startsWith("sk_"),
  NEXT_PUBLIC_APP_URL: z.preprocess(blank, z.url({ protocol: /^https?$/ }).optional()),

  STRIPE_SECRET_KEY: z.preprocess(blank, z.string().regex(/^(sk|rk)_/).optional()),
  STRIPE_WEBHOOK_SECRET: z.preprocess(blank, z.string().startsWith("whsec_").optional()),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.preprocess(blank, z.string().startsWith("pk_").optional()),
  STRIPE_PRICE_PRO: optional,
  STRIPE_PRICE_AGENCY: optional,

  RESEND_API_KEY: z.preprocess(blank, z.string().startsWith("re_").optional()),
  RESEND_FROM_EMAIL: optional,

  GEMINI_API_KEY: optional,

  /** Verifies Clerk's user webhooks (/api/webhooks/clerk). Without it users are still created on their first save. */
  CLERK_WEBHOOK_SIGNING_SECRET: z.preprocess(blank, z.string().startsWith("whsec_").optional()),
  /** Pool size per serverless instance; see src/lib/prisma.ts. */
  DATABASE_POOL_MAX: z.preprocess(blank, z.coerce.number().int().min(1).max(50).optional()),

  /** Vercel sends it to /api/cron/overdue; without it the nightly overdue job is refused. */
  CRON_SECRET: z.preprocess(blank, z.string().min(16, "use at least 16 characters").optional()),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** The validated environment. Throws, listing every problem, if the core is missing or malformed. */
export function getEnv(): Env {
  if (cached) return cached;

  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `  ${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid environment variables:\n${problems.join("\n")}`);
  }
  cached = parsed.data;
  return cached;
}

/** Which optional features are fully configured. */
export function features(env: Env = getEnv()) {
  return {
    stripe: Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET && env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY),
    email: Boolean(env.RESEND_API_KEY),
    ai: Boolean(env.GEMINI_API_KEY),
  };
}

/** Checks the environment at boot and warns about features that are off. */
export function checkEnvAtBoot() {
  const env = getEnv();
  const on = features(env);
  const off = Object.entries(on).filter(([, enabled]) => !enabled).map(([name]) => name);
  if (off.length) {
    console.warn(`FreelanceOS: not configured, so turned off: ${off.join(", ")}. See .env.example.`);
  }
  if (on.email && !env.RESEND_FROM_EMAIL) {
    console.warn("FreelanceOS: RESEND_FROM_EMAIL is not set; Resend's test sender only delivers to your own address.");
  }
  if (process.env.NODE_ENV === "production" && !env.CLERK_WEBHOOK_SIGNING_SECRET) {
    console.warn("FreelanceOS: CLERK_WEBHOOK_SIGNING_SECRET is not set; Clerk profile changes and account deletions won't reach the database.");
  }
  if (process.env.NODE_ENV === "production" && !env.CRON_SECRET) {
    console.warn("FreelanceOS: CRON_SECRET is not set; the nightly job that marks invoices overdue will be refused.");
  }
  if (process.env.NODE_ENV === "production" && !env.NEXT_PUBLIC_APP_URL && !process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    console.warn("FreelanceOS: NEXT_PUBLIC_APP_URL is not set; links in emails and Stripe redirects may be wrong.");
  }
}
