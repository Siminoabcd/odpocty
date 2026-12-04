/**
 * Reads DATABASE_URL and drops parameters postgres.js can't handle.
 * Neon adds "channel_binding=require" to its connection strings; postgres.js would send it
 * to the server as a setting, which fails. Neon connects fine without it (sslmode=require stays).
 */
export function databaseUrl(): string {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL is not set. See .env.example.");
  const url = new URL(raw);
  url.searchParams.delete("channel_binding");
  return url.toString();
}