import { cookies } from "next/headers";
import { buildMonthWorkbook, workbookFileName } from "@/lib/export-xlsx";
import { isValidMonth } from "@/lib/months";
import { getMonthSheet } from "@/lib/readings";
import { isValidSessionToken, SESSION_COOKIE } from "@/lib/session-token";

export async function GET(_request: Request, ctx: RouteContext<"/api/export/[month]">) {
  // Check the session here too, not only in proxy.ts.
  if (!(await isValidSessionToken((await cookies()).get(SESSION_COOKIE)?.value))) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { month } = await ctx.params;
  if (!isValidMonth(month)) {
    return new Response("Invalid month", { status: 400 });
  }

  const sheet = await getMonthSheet(month);
  const buffer = await buildMonthWorkbook(sheet);

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${workbookFileName(month)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
