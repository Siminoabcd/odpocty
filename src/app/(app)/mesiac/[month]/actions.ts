"use server";

import { refresh, revalidatePath } from "next/cache";
import { isEmailConfigured, sendMonthEmail } from "@/lib/email";
import { buildMonthWorkbook, workbookFileName } from "@/lib/export-xlsx";
import { isValidMonth } from "@/lib/months";
import { getMonthSheet, markReportSent, saveReadings } from "@/lib/readings";
import { requireSession } from "@/lib/session";

export type ActionResult =
  | { status: "idle" }
  | { status: "ok" | "error"; message: string; at: number };

const fail = (message: string): ActionResult => ({ status: "error", message, at: Date.now() });

export async function saveReadingsAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSession();

  const month = String(formData.get("month") ?? "");
  if (!isValidMonth(month)) return fail("Neplatný mesiac.");

  // Never trust the client: re-validate everything that came from the form.
  let entries: { meterId: number; value: number | null }[];
  try {
    const raw: unknown = JSON.parse(String(formData.get("entries") ?? "[]"));
    if (!Array.isArray(raw)) throw new Error();
    entries = raw.map((e) => {
      const meterId = Number(e?.meterId);
      const value = e?.value === null ? null : Number(e?.value);
      if (!Number.isInteger(meterId) || meterId <= 0) throw new Error();
      if (value !== null && (!Number.isFinite(value) || value < 0 || value > 1e10)) throw new Error();
      return { meterId, value };
    });
  } catch {
    return fail("Niektoré hodnoty nie sú platné čísla.");
  }

  await saveReadings(month, entries);
  revalidatePath("/");
  return { status: "ok", at: Date.now(), message: "Uložené" };
}

export async function sendReportAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireSession();

  const month = String(formData.get("month") ?? "");
  if (!isValidMonth(month)) return fail("Neplatný mesiac.");
  if (!isEmailConfigured()) {
    return fail("E-mail nie je nastavený (SMTP_* a MAIL_TO v .env).");
  }

  try {
    const sheet = await getMonthSheet(month);
    const content = await buildMonthWorkbook(sheet);
    const to = await sendMonthEmail(sheet, { filename: workbookFileName(month), content });
    await markReportSent(month, to);
  } catch (err) {
    console.error("Sending report failed", err);
    return fail("Odoslanie zlyhalo. Skontroluj nastavenie SMTP.");
  }

  revalidatePath("/");
  refresh();
  return { status: "ok", at: Date.now(), message: "Odoslané" };
}
