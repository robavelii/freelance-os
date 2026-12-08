import { PrismaClient } from "../lib/prisma/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

/**
 * One client per process, in production too. On serverless each warm
 * instance keeps its own pool, so the pool must stay small or a traffic spike
 * opens instances x pool size connections and exhausts the database. Point
 * DATABASE_URL at a pooler (Neon's "-pooler" host, Supabase's port 6543,
 * PgBouncer) and keep the per-instance pool at a few connections.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function poolSize(): number {
  const configured = Number(process.env.DATABASE_POOL_MAX);
  if (Number.isInteger(configured) && configured > 0) return configured;
  return process.env.VERCEL ? 3 : 10;
}

function createPrismaClient() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: poolSize(),
    // Let idle connections go before a suspended instance holds them open.
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter });
}

export const prisma = (globalForPrisma.prisma ??= createPrismaClient());
