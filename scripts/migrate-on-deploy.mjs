// Applies pending migrations before a production build on Vercel, and only
// then: preview deployments often share the production database, and a
// branch's migration must not reach it before the branch is merged.
//
// A failed migration fails the build, so the previous deployment stays live.
import { execFileSync } from "node:child_process";

const env = process.env.VERCEL_ENV;
if (env !== "production") {
  console.log(`migrate-on-deploy: skipped (VERCEL_ENV=${env ?? "unset"})`);
  process.exit(0);
}
if (!process.env.DIRECT_URL && !process.env.DATABASE_URL) {
  console.error("migrate-on-deploy: neither DIRECT_URL nor DATABASE_URL is set");
  process.exit(1);
}

console.log("migrate-on-deploy: applying migrations");
execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit" });
