import type { Utility } from "@/db/schema";

export const UTILITY_NAME: Record<Utility, string> = { electricity: "elektrina", water: "voda", gas: "plyn" };

/**
 * What to call one reading inside its place: its own label ("deň", "merač 3"),
 * or the utility name when a place has e.g. electricity and water. Null for a place's only reading.
 */
export function fieldLabel(meter: { label: string; utility: Utility }, readingsInPlace: number): string | null {
  if (meter.label) return meter.label;
  return readingsInPlace > 1 ? UTILITY_NAME[meter.utility] : null;
}
