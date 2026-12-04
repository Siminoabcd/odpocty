// Syncs places and meters with src/db/seed-data.ts. Safe to run again after editing the list.
// Usage: npm run db:seed
import { config } from "dotenv";
import postgres from "postgres";
import { and, eq, notInArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { meters, places } from "../src/db/schema";
import { seedPlaces } from "../src/db/seed-data";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const client = postgres(url, { max: 1, prepare: false });
  const db = drizzle(client);

  for (const [i, p] of seedPlaces.entries()) {
    const sortOrder = (i + 1) * 10;
    const [place] = await db
      .insert(places)
      .values({ name: p.name, sortOrder })
      .onConflictDoUpdate({ target: places.name, set: { sortOrder, active: true } })
      .returning({ id: places.id });

    const keep: number[] = [];
    for (const [j, m] of p.meters.entries()) {
      const row = { placeId: place.id, utility: m.utility, label: m.label ?? "", unit: m.unit ?? null, sortOrder: j };
      const [meter] = await db
        .insert(meters)
        .values(row)
        .onConflictDoUpdate({
          target: [meters.placeId, meters.utility, meters.label],
          set: { unit: row.unit, sortOrder: row.sortOrder, active: true },
        })
        .returning({ id: meters.id });
      keep.push(meter.id);
    }

    // Readings removed from (or renamed in) the list are hidden too, with their history kept.
    await db
      .update(meters)
      .set({ active: false })
      .where(and(eq(meters.placeId, place.id), notInArray(meters.id, keep)));
  }

  // Places no longer in the list are hidden, not deleted, so their history is kept.
  const hidden = await db
    .update(places)
    .set({ active: false })
    .where(notInArray(places.name, seedPlaces.map((p) => p.name)))
    .returning({ name: places.name });

  await client.end();
  console.log(`Seeded ${seedPlaces.length} places.` + (hidden.length ? ` Hidden: ${hidden.map((h) => h.name).join(", ")}` : ""));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
