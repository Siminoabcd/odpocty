import "server-only";
import ExcelJS from "exceljs";
import type { Utility } from "@/db/schema";
import { formatMonth } from "./months";
import { DEFAULT_UNIT, type MonthSheet, type SheetMeter } from "./readings";

const COLUMN: Record<Utility, number> = { electricity: 2, water: 3, gas: 4 };
const THIN = { style: "thin" } as const;
const BOLD = { name: "Calibri", size: 11, bold: true };
const BORDER = { top: THIN, left: THIN, bottom: THIN, right: THIN };

/**
 * Builds the sheet in the same layout as the original Excel:
 * "Mesiac:" on top, then one row per place with columns elektrina / voda / plyn.
 * A place with several readings of the same kind (Raj bývania day/night, STK's 7 meters)
 * gets indented sub-rows under its name.
 */
export async function buildMonthWorkbook(sheet: MonthSheet): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Hárok1", {
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws.columns = [{ width: 34 }, { width: 18 }, { width: 14 }, { width: 14 }];

  const month = ws.getRow(1);
  month.getCell(1).value = "Mesiac:";
  month.getCell(1).alignment = { horizontal: "right" };
  month.getCell(2).value = formatMonth(sheet.month);
  month.getCell(2).alignment = { horizontal: "center" };
  for (const c of [1, 2]) {
    month.getCell(c).font = BOLD;
    month.getCell(c).border = BORDER;
  }

  const header = ws.getRow(2);
  header.values = ["Odberné miesto:", "elektrina v kWh", "voda v m3", "plyn v m3"];
  header.getCell(1).font = BOLD;
  for (const c of [2, 3, 4]) header.getCell(c).alignment = { horizontal: "right" };

  const rows: (string | number | null)[][] = [];
  const subRows = new Set<number>();

  for (const place of sheet.places) {
    const byUtility = new Map<Utility, SheetMeter[]>();
    for (const m of place.meters) byUtility.set(m.utility, [...(byUtility.get(m.utility) ?? []), m]);

    const main: (string | number | null)[] = [place.name, null, null, null];
    const subs: (string | number | null)[][] = [];
    for (const [utility, ms] of byUtility) {
      if (ms.length === 1) {
        main[COLUMN[utility] - 1] = ms[0].value;
      } else {
        for (const m of ms) {
          const unitNote = m.unit !== DEFAULT_UNIT[m.utility] ? ` (${m.unit})` : "";
          const sub: (string | number | null)[] = [`– ${m.label}${unitNote}`, null, null, null];
          sub[COLUMN[utility] - 1] = m.value;
          subs.push(sub);
        }
      }
    }
    rows.push(main);
    for (const s of subs) {
      subRows.add(rows.length);
      rows.push(s);
    }
  }

  rows.forEach((values, i) => {
    const row = ws.getRow(3 + i);
    row.values = values;
    if (subRows.has(i)) row.getCell(1).alignment = { horizontal: "left", indent: 2 };
  });

  const lastRow = 2 + rows.length;
  for (let r = 2; r <= lastRow; r++) {
    for (let c = 1; c <= 4; c++) ws.getRow(r).getCell(c).border = BORDER;
  }

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function workbookFileName(month: string): string {
  return `odpocty-${month}.xlsx`;
}
