import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { isEmailConfigured } from "@/lib/email";
import { addMonths, formatMonth, isValidMonth } from "@/lib/months";
import { getMonthSheet } from "@/lib/readings";
import { ReadingsForm } from "./ReadingsForm";

export default function MonthPage({ params }: PageProps<"/mesiac/[month]">) {
  return (
    <Suspense fallback={<FormSkeleton />}>
      <MonthContent params={params} />
    </Suspense>
  );
}

async function MonthContent({ params }: { params: PageProps<"/mesiac/[month]">["params"] }) {
  await connection();
  const { month } = await params;
  if (!isValidMonth(month)) notFound();

  const sheet = await getMonthSheet(month);

  return (
    <main className="pb-40">
      <nav className="mb-5 flex items-center justify-between gap-2">
        <MonthLink month={addMonths(month, -1)} label="‹" />
        <h1 className="text-center text-2xl font-semibold tracking-tight first-letter:uppercase">
          {formatMonth(month)}
        </h1>
        <MonthLink month={addMonths(month, 1)} label="›" />
      </nav>
      {/* key resets the form state when switching months */}
      <ReadingsForm key={month} sheet={sheet} emailConfigured={isEmailConfigured()} />
    </main>
  );
}

function MonthLink({ month, label }: { month: string; label: string }) {
  return (
    <Link
      href={`/mesiac/${month}`}
      aria-label={formatMonth(month)}
      className="grid size-11 place-items-center rounded-full border border-line bg-surface text-2xl leading-none text-muted"
    >
      {label}
    </Link>
  );
}

function FormSkeleton() {
  return (
    <div className="space-y-2 pt-16" aria-busy="true">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="h-[88px] animate-pulse rounded-2xl border border-line bg-surface" />
      ))}
    </div>
  );
}
