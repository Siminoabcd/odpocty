import "server-only";
import postgres from "postgres";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

export type DB = PostgresJsDatabase<typeof schema>;

// Reuse one connection across hot reloads in dev and across warm serverless invocations.
const globalForDb = globalThis as unknown as { __db?: DB };

function createDb(): DB {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. See .env.example.");
  }
  // prepare:false keeps it compatible with Neon/Supabase connection poolers.
  const client = postgres(url, { prepare: false, max: 1 });
  return drizzle(client, { schema });
}

function getDb(): DB {
  return (globalForDb.__db ??= createDb());
}

// Connect lazily on first use, so `next build` works without a database.
export const db = new Proxy({} as DB, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});

export { schema };
