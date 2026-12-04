import "server-only";
import nodemailer from "nodemailer";
import { fieldLabel } from "./labels";
import { formatMonth, formatNumber } from "./months";
import type { MonthSheet } from "./readings";

export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.MAIL_TO);
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const CELL = "padding:4px 12px 4px 0;border-bottom:1px solid #ddd";

/** A plain table in the email body, so it's readable on a phone without opening the attachment. */
function renderHtml(sheet: MonthSheet): string {
  const rows = sheet.places
    .flatMap((p) =>
      p.meters.map((m) => {
        const sub = fieldLabel(m, p.meters.length);
        const label = sub ? `${p.name} – ${sub}` : p.name;
        const value = m.value === null ? "—" : `${formatNumber(m.value)} ${m.unit}`;
        return `<tr><td style="${CELL}">${escapeHtml(label)}</td><td style="${CELL};padding-right:0;text-align:right;white-space:nowrap">${escapeHtml(value)}</td></tr>`;
      }),
    )
    .join("");
  return `<p>Ahoj mami,</p><p>posielam stavy meračov za ${formatMonth(sheet.month)}. Tabuľka je aj v prílohe.</p><table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">${rows}</table>`;
}

export async function sendMonthEmail(sheet: MonthSheet, attachment: { filename: string; content: Buffer }) {
  const port = Number(process.env.SMTP_PORT ?? 465);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });

  const to = process.env.MAIL_TO!;
  await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: `Odpočty meračov – ${formatMonth(sheet.month)}`,
    html: renderHtml(sheet),
    attachments: [attachment],
  });
  return to;
}
