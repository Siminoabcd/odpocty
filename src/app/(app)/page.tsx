import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { addMonths, currentMonth, formatMonth } from "@/lib/months";
import { getMonthSummaries } from "@/lib/readings";

export default function HomePage() {
  return (
    <main className="pb-12">
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">Mesiace</h1>
      <Suspense fallback={<MonthListSkeleton />}>
        <MonthList />
      </Suspense>
    </main>
  );
}

async function MonthList() {
  await connection();
  const { totalMeters, months } = await getMonthSummaries();
  const now = currentMonth();
  const list = Array.from({ length: 12 }, (_, i) => addMonths(now, -i));

  return (
    <ul className="space-y-2">
      {list.map((month) => {
        const summary = months.get(month);
        const filled = summary?.filled ?? 0;
        const done = filled >= totalMeters;
        return (
          <li key={month}>
            <Link
              href={`/mesiac/${month}`}
              className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3.5 active:scale-[0.99]"
            >
              <span>
                <span className="block font-medium first-letter:uppercase">{formatMonth(month)}</span>
                <span className="text-sm text-muted tabular">
                  {filled === 0 ? "Zatiaľ nič" : `${filled} / ${totalMeters} odpočtov`}
                </span>
              </span>
              {summary?.sentAt ? (
                <Badge tone="accent">Odoslané</Badge>
              ) : done ? (
                <Badge tone="muted">Hotové</Badge>
              ) : filled > 0 ? (
                <Badge tone="warn">Rozpracované</Badge>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Badge({ tone, children }: { tone: "accent" | "warn" | "muted"; children: React.ReactNode }) {
  const styles = {
    accent: "bg-accent-soft text-accent",
    warn: "bg-warn-soft text-warn",
    muted: "bg-bg text-muted",
  }[tone];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${styles}`}>{children}</span>;
}

function MonthListSkeleton() {
  return (
    <ul className="space-y-2" aria-busy="true">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="h-[70px] animate-pulse rounded-2xl border border-line bg-surface" />
      ))}
    </ul>
  );
}
