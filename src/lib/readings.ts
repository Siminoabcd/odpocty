import "server-only";
import { and, asc, count, eq, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { meters, places, readings, reports, type Utility } from "@/db/schema";

export const DEFAULT_UNIT: Record<Utility, string> = { electricity: "kWh", water: "m³", gas: "m³" };

export type SheetMeter = {
  meterId: number;
  utility: Utility;
  /** "" when it's the place's only reading of this utility. */
  label: string;
  unit: string;
  value: number | null;
  /** Latest reading before this month (not necessarily last month, in case one was skipped). */
  previous: { month: string; value: number } | null;
  /** previous minus the one before it; used to spot unusual jumps. */
  previousConsumption: number | null;
};

export type SheetPlace = { id: number; name: string; meters: SheetMeter[] };

export type MonthSheet = {
  month: string;
  places: SheetPlace[];
  report: { sentAt: Date; sentTo: string } | null;
};

export async function getMonthSheet(month: string): Promise<MonthSheet> {
  const [meterRows, readingRows, reportRow] = await Promise.all([
    db
      .select({
        placeId: places.id,
        placeName: places.name,
        meterId: meters.id,
        utility: meters.utility,
        label: meters.label,
        unit: meters.unit,
      })
      .from(meters)
      .innerJoin(places, eq(meters.placeId, places.id))
      .where(and(eq(places.active, true), eq(meters.active, true)))
      .orderBy(asc(places.sortOrder), asc(meters.sortOrder)),
    // The whole history up to this month is tiny (24 meters x 12 months a year), so just load it.
    db
      .select({ meterId: readings.meterId, month: readings.month, value: readings.value })
      .from(readings)
      .where(lte(readings.month, month))
      .orderBy(sql`${readings.month} desc`),
    db.select().from(reports).where(eq(reports.month, month)).limit(1),
  ]);

  const byMeter = new Map<number, { month: string; value: number }[]>();
  for (const r of readingRows) {
    const list = byMeter.get(r.meterId) ?? [];
    list.push({ month: r.month, value: r.value });
    byMeter.set(r.meterId, list);
  }

  const placeMap = new Map<number, SheetPlace>();
  for (const m of meterRows) {
    const history = byMeter.get(m.meterId) ?? []; // newest first
    const current = history[0]?.month === month ? history[0] : null;
    const older = current ? history.slice(1) : history;
    const previous = older[0] ?? null;
    const beforePrevious = older[1] ?? null;

    const place = placeMap.get(m.placeId) ?? { id: m.placeId, name: m.placeName, meters: [] };
    place.meters.push({
      meterId: m.meterId,
      utility: m.utility,
      label: m.label,
      unit: m.unit ?? DEFAULT_UNIT[m.utility],
      value: current?.value ?? null,
      previous,
      previousConsumption: previous && beforePrevious ? previous.value - beforePrevious.value : null,
    });
    placeMap.set(m.placeId, place);
  }

  return {
    month,
    places: [...placeMap.values()],
    report: reportRow[0] ? { sentAt: reportRow[0].sentAt, sentTo: reportRow[0].sentTo } : null,
  };
}

/** Saves the whole form at once. An empty field deletes that month's reading. */
export async function saveReadings(month: string, entries: { meterId: number; value: number | null }[]) {
  await db.transaction(async (tx) => {
    for (const { meterId, value } of entries) {
      if (value === null) {
        await tx.delete(readings).where(and(eq(readings.meterId, meterId), eq(readings.month, month)));
      } else {
        await tx
          .insert(readings)
          .values({ meterId, month, value })
          .onConflictDoUpdate({
            target: [readings.meterId, readings.month],
            set: { value, updatedAt: sql`now()` },
          });
      }
    }
  });
}

export async function markReportSent(month: string, sentTo: string) {
  const sentAt = new Date();
  await db
    .insert(reports)
    .values({ month, sentAt, sentTo })
    .onConflictDoUpdate({ target: reports.month, set: { sentAt, sentTo } });
}

export type MonthSummary = { filled: number; sentAt: Date | null };

/** For the home page: how many readings each month has and whether it was sent. */
export async function getMonthSummaries(): Promise<{ totalMeters: number; months: Map<string, MonthSummary> }> {
  const [[{ total }], counts, sent] = await Promise.all([
    db
      .select({ total: count() })
      .from(meters)
      .innerJoin(places, eq(meters.placeId, places.id))
      .where(and(eq(places.active, true), eq(meters.active, true))),
    // Only count readings of places still in use, so hidden places don't inflate the numbers.
    db
      .select({ month: readings.month, filled: count() })
      .from(readings)
      .innerJoin(meters, eq(readings.meterId, meters.id))
      .innerJoin(places, eq(meters.placeId, places.id))
      .where(and(eq(places.active, true), eq(meters.active, true)))
      .groupBy(readings.month),
    db.select({ month: reports.month, sentAt: reports.sentAt }).from(reports),
  ]);

  const months = new Map<string, MonthSummary>();
  for (const c of counts) months.set(c.month, { filled: c.filled, sentAt: null });
  for (const s of sent) months.set(s.month, { filled: months.get(s.month)?.filled ?? 0, sentAt: s.sentAt });
  return { totalMeters: total, months };
}
