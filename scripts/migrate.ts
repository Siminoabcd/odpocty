// Applies the SQL migrations in ./drizzle to DATABASE_URL.  Usage: npm run db:migrate
import { config } from "dotenv";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { databaseUrl } from "../src/db/url";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const client = postgres(databaseUrl(), { max: 1, prepare: false, onnotice: () => {} });
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  await client.end();
  console.log("Migrations applied.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
