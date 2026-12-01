import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../../drizzle/schema";

const globalForDb = globalThis as unknown as {
  __pgPool?: Pool;
};

export function hasDatabaseUrl(): boolean {
  const url = process.env["DATABASE_URL"]?.trim();
  return Boolean(url && (url.startsWith("postgres://") || url.startsWith("postgresql://")));
}

export function getDb() {
  if (!hasDatabaseUrl()) return null;
  const connectionString = process.env["DATABASE_URL"]!.trim();
  if (!globalForDb.__pgPool) {
    const isLocal =
      connectionString.includes("localhost") ||
      connectionString.includes("127.0.0.1") ||
      connectionString.includes("sslmode=disable");
    const pool = new Pool({
      connectionString,
      max: 5, // Tối ưu cho Supabase PgBouncer Transaction Pooler (port 6543)
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 8000,
      allowExitOnIdle: true,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
    });
    pool.on("error", (err) => {
      console.warn("[PostgreSQL Pool warning]:", err.message);
    });
    globalForDb.__pgPool = pool;
  }
  return drizzle(globalForDb.__pgPool, { schema });
}

export type DbInstance = NonNullable<ReturnType<typeof getDb>>;
