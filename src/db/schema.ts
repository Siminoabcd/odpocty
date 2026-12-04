import {
  boolean,
  integer,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
  varchar,
} from "drizzle-orm/pg-core";

/** Decides the Excel column: elektrina / voda / plyn. */
export const utilityEnum = pgEnum("utility", ["electricity", "water", "gas"]);
export type Utility = (typeof utilityEnum.enumValues)[number];

/** One place on the sheet (one row, or a row with sub-rows if it has several readings). */
export const places = pgTable("places", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  sortOrder: integer("sort_order").notNull(),
  active: boolean("active").notNull().default(true),
});

/**
 * One number you write down. A place can have several:
 *  - electricity + water (AB ubytovňa pôvodná)
 *  - day + night (Raj bývania: label "deň" / "noc")
 *  - many sub-meters or registers (STK - DLK: 7 labelled readings)
 */
export const meters = pgTable(
  "meters",
  {
    id: serial("id").primaryKey(),
    placeId: integer("place_id")
      .notNull()
      .references(() => places.id, { onDelete: "cascade" }),
    utility: utilityEnum("utility").notNull(),
    /** Empty string = the place's only reading of this utility. */
    label: text("label").notNull().default(""),
    /** Overrides the default unit (kWh / m³), e.g. "kvarh" for a reactive-energy register. */
    unit: text("unit"),
    sortOrder: integer("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
  },
  (t) => [unique("meters_place_utility_label").on(t.placeId, t.utility, t.label)],
);

/** The raw meter reading for one month. Month is stored as "YYYY-MM". */
export const readings = pgTable(
  "readings",
  {
    id: serial("id").primaryKey(),
    meterId: integer("meter_id")
      .notNull()
      .references(() => meters.id, { onDelete: "cascade" }),
    month: varchar("month", { length: 7 }).notNull(),
    value: numeric("value", { precision: 14, scale: 3, mode: "number" }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("readings_meter_month").on(t.meterId, t.month)],
);

/** Log of when a month was emailed, so the app can show "sent on ...". */
export const reports = pgTable("reports", {
  month: varchar("month", { length: 7 }).primaryKey(),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull(),
  sentTo: text("sent_to").notNull(),
});
