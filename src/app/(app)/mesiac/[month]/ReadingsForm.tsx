"use client";

import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { MonthSheet, SheetMeter } from "@/lib/readings";
import { fieldLabel } from "@/lib/labels";
import { addMonths, formatMonth, formatNumber } from "@/lib/months";
import { saveReadingsAction, sendReportAction, type ActionResult } from "./actions";

const IDLE: ActionResult = { status: "idle" };

type Values = Record<number, string>;

/** "12 345,5" or "12345.5" -> 12345.5; "" -> null */
function parseReading(input: string): number | null | "invalid" {
  const t = input.replace(/\s/g, "").replace(",", ".");
  if (t === "") return null;
  if (!/^\d+(\.\d+)?$/.test(t)) return "invalid";
  return Number(t);
}

function toInput(value: number | null): string {
  return value === null ? "" : String(value).replace(".", ",");
}

// --- Draft in localStorage, so a reload while walking between meters loses nothing. ---
const draftKey = (month: string) => `odpocty-draft-${month}`;
function readDraft(month: string): string | null {
  try {
    return localStorage.getItem(draftKey(month));
  } catch {
    return null;
  }
}
function writeDraft(month: string, values: Values | null) {
  try {
    if (values) localStorage.setItem(draftKey(month), JSON.stringify(values));
    else localStorage.removeItem(draftKey(month));
  } catch {
    /* storage unavailable (private mode) - the app still works without drafts */
  }
}
const noopSubscribe = () => () => {};

export function ReadingsForm({ sheet, emailConfigured }: { sheet: MonthSheet; emailConfigured: boolean }) {
  const { month } = sheet;
  const meters = sheet.places.flatMap((p) => p.meters);

  const [saved, setSaved] = useState<Values>(() =>
    Object.fromEntries(meters.map((m) => [m.meterId, toInput(m.value)])),
  );
  const [values, setValues] = useState<Values>(saved);

  const [saveState, saveAction, saving] = useActionState<ActionResult, FormData>(async (prev, formData) => {
    const result = await saveReadingsAction(prev, formData);
    if (result.status === "ok") {
      setSaved(JSON.parse(String(formData.get("snapshot"))));
      writeDraft(month, null);
    }
    return result;
  }, IDLE);
  const [sendState, sendAction, sending] = useActionState<ActionResult, FormData>(sendReportAction, IDLE);

  const parsed = Object.fromEntries(meters.map((m) => [m.meterId, parseReading(values[m.meterId] ?? "")]));
  const dirty = meters.some((m) => values[m.meterId] !== saved[m.meterId]);
  const hasInvalid = Object.values(parsed).some((v) => v === "invalid");
  const filled = Object.values(parsed).filter((v) => typeof v === "number").length;
  const missing = meters.length - filled;

  // Offer to restore a draft that differs from what's on screen and from what's saved.
  const draft = useSyncExternalStore(noopSubscribe, () => readDraft(month), () => null);
  const draftValues: Values | null = draft ? JSON.parse(draft) : null;
  const showDraftBanner =
    draftValues !== null &&
    JSON.stringify(draftValues) !== JSON.stringify(values) &&
    JSON.stringify(draftValues) !== JSON.stringify(saved);

  // Warn before leaving the page with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function setValue(meterId: number, value: string) {
    const next = { ...values, [meterId]: value };
    setValues(next);
    writeDraft(month, next);
  }

  // Enter jumps to the next field, so you can go meter by meter without scrolling.
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  function focusNext(index: number) {
    const next = inputs.current[index + 1];
    if (next) {
      next.focus();
      next.scrollIntoView({ block: "center", behavior: "smooth" });
    } else {
      inputs.current[index]?.blur();
    }
  }

  const entries = meters.map((m) => ({
    meterId: m.meterId,
    value: typeof parsed[m.meterId] === "number" ? parsed[m.meterId] : null,
  }));

  let inputIndex = 0;

  return (
    <>
      {showDraftBanner && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
          <span>Máš neuložený koncept z minula.</span>
          <span className="flex shrink-0 gap-3 font-medium">
            <button type="button" onClick={() => setValues(draftValues!)}>
              Obnoviť
            </button>
            <button
              type="button"
              onClick={() => {
                writeDraft(month, null);
                setValues({ ...values }); // re-render so the banner disappears
              }}
            >
              Zahodiť
            </button>
          </span>
        </div>
      )}

      <form id="readings" action={saveAction} className="space-y-2">
        <input type="hidden" name="month" value={month} />
        <input type="hidden" name="entries" value={JSON.stringify(entries)} />
        <input type="hidden" name="snapshot" value={JSON.stringify(values)} />

        {sheet.places.map((place) => {
          const multi = place.meters.length > 1;
          return (
            <section key={place.id} className="rounded-2xl border border-line bg-surface px-4 py-3.5">
              {multi && <h2 className="mb-2 font-medium">{place.name}</h2>}
              <div className={multi ? "grid grid-cols-2 gap-x-3 gap-y-4" : ""}>
                {place.meters.map((m) => {
                  const index = inputIndex++;
                  const id = `meter-${m.meterId}`;
                  const sub = fieldLabel(m, place.meters.length);
                  return (
                    <MeterField
                      key={m.meterId}
                      id={id}
                      label={sub ? sub.charAt(0).toUpperCase() + sub.slice(1) : place.name}
                      compact={multi}
                      meter={m}
                      month={month}
                      raw={values[m.meterId] ?? ""}
                      parsed={parsed[m.meterId]}
                      inputRef={(el) => {
                        inputs.current[index] = el;
                      }}
                      onChange={(v) => setValue(m.meterId, v)}
                      onEnter={() => focusNext(index)}
                    />
                  );
                })}
              </div>
            </section>
          );
        })}
      </form>

      <BottomBar
        month={month}
        filled={filled}
        total={meters.length}
        missing={missing}
        dirty={dirty}
        hasInvalid={hasInvalid}
        saving={saving}
        sending={sending}
        saveState={saveState}
        sendState={sendState}
        sendAction={sendAction}
        emailConfigured={emailConfigured}
        report={sheet.report}
      />
    </>
  );
}

function MeterField(props: {
  id: string;
  label: string;
  /** Inside a multi-reading card (half width): show the hint on two short lines. */
  compact: boolean;
  meter: SheetMeter;
  month: string;
  raw: string;
  parsed: number | null | "invalid";
  inputRef: (el: HTMLInputElement | null) => void;
  onChange: (value: string) => void;
  onEnter: () => void;
}) {
  const { id, label, compact, meter, month, raw, parsed, inputRef, onChange, onEnter } = props;
  const unit = meter.unit;
  const prev = meter.previous;
  const consumption = typeof parsed === "number" && prev ? parsed - prev.value : null;

  let warning: string | null = null;
  if (parsed === "invalid") {
    warning = "Toto nie je číslo.";
  } else if (consumption !== null && consumption < 0) {
    warning = "Menej ako minule. Preklep, alebo vymenený merač?";
  } else if (consumption !== null && meter.previousConsumption && consumption > 3 * meter.previousConsumption) {
    warning = `Spotreba je viac ako 3× vyššia ako minule (${formatNumber(meter.previousConsumption)} ${unit}).`;
  }

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] leading-snug">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          ref={inputRef}
          type="text"
          inputMode="decimal"
          enterKeyHint="next"
          autoComplete="off"
          value={raw}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onEnter();
            }
          }}
          placeholder={prev ? formatNumber(prev.value) : ""}
          aria-invalid={parsed === "invalid"}
          className={`tabular w-full rounded-xl border bg-bg py-2.5 pr-14 pl-3 text-lg outline-none placeholder:text-muted/50 focus:ring-2 ${
            warning ? "border-warn focus:ring-warn/30" : "border-line focus:border-accent focus:ring-accent/30"
          }`}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">
          {unit}
        </span>
      </div>
      <p className="tabular mt-1 text-[13px] text-muted">
        {prev ? (
          <>
            minule {formatNumber(prev.value)}
            {prev.month !== addMonths(month, -1) && ` (${formatMonth(prev.month)})`}
            {consumption !== null && consumption >= 0 && (
              <>
                {compact ? <br /> : " · "}
                spotreba {formatNumber(consumption)} {unit}
              </>
            )}
          </>
        ) : (
          "bez predchádzajúceho odpočtu"
        )}
      </p>
      {warning && <p className="mt-1 text-[13px] font-medium text-warn">{warning}</p>}
    </div>
  );
}

function BottomBar(props: {
  month: string;
  filled: number;
  total: number;
  missing: number;
  dirty: boolean;
  hasInvalid: boolean;
  saving: boolean;
  sending: boolean;
  saveState: ActionResult;
  sendState: ActionResult;
  sendAction: (formData: FormData) => void;
  emailConfigured: boolean;
  report: MonthSheet["report"];
}) {
  const { month, filled, total, missing, dirty, hasInvalid, saving, sending, saveState, sendState } = props;
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(t);
  }, [confirming]);

  // Show whichever happened last: a save, a send, or the stored "sent on" date.
  const events = [
    ...[saveState, sendState].flatMap((s) => (s.status === "idle" ? [] : [s])),
    ...(props.report
      ? [
          {
            status: "ok" as const,
            at: props.report.sentAt.getTime(),
            message: `Odoslané ${new Intl.DateTimeFormat("sk-SK", { dateStyle: "short", timeStyle: "short" }).format(props.report.sentAt)}`,
          },
        ]
      : []),
  ].sort((a, b) => b.at - a.at);
  const latest = events[0];

  let status: React.ReactNode = null;
  if (hasInvalid) status = <span className="text-danger">Oprav neplatné hodnoty</span>;
  else if (dirty) status = <span className="text-warn">Neuložené zmeny</span>;
  else if (latest)
    status = <span className={latest.status === "error" ? "text-danger" : "text-accent"}>{latest.message}</span>;

  const blocked = dirty || hasInvalid;

  return (
    <div className="fixed inset-x-0 bottom-0 border-t border-line bg-surface/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-xl px-4 pt-3 pb-3">
        <div className="mb-2.5 flex items-center justify-between text-sm">
          <span className="tabular text-muted">
            {filled} / {total} vyplnených
          </span>
          <span role="status" className="font-medium">
            {status}
          </span>
        </div>
        <div className="grid grid-cols-[1fr_auto_auto] gap-2">
          <button
            type="submit"
            form="readings"
            disabled={!dirty || hasInvalid || saving}
            className="rounded-xl bg-accent px-4 py-3 font-semibold text-accent-ink disabled:bg-line disabled:text-muted"
          >
            {saving ? "Ukladám…" : "Uložiť"}
          </button>

          {blocked ? (
            <span className="rounded-xl border border-line px-4 py-3 text-muted/60" title="Najprv ulož zmeny">
              .xlsx
            </span>
          ) : (
            <a
              href={`/api/export/${month}`}
              download
              className="rounded-xl border border-line px-4 py-3 font-medium"
            >
              .xlsx
            </a>
          )}

          <form
            action={(formData) => {
              setConfirming(false);
              props.sendAction(formData);
            }}
          >
            <input type="hidden" name="month" value={month} />
            {/* Different keys matter: if React reused one <button> and switched its type to "submit"
                during the first tap, that same tap would already send the email. */}
            {confirming && !blocked ? (
              <button key="confirm" type="submit" className="h-full rounded-xl bg-ink px-4 py-3 font-semibold text-bg">
                {sending ? "Posielam…" : missing > 0 ? `Chýba ${missing}. Poslať?` : "Naozaj poslať?"}
              </button>
            ) : (
              <button
                key="ask"
                type="button"
                disabled={blocked || sending || !props.emailConfigured}
                title={!props.emailConfigured ? "E-mail nie je nastavený" : undefined}
                onClick={() => setConfirming(true)}
                className="h-full rounded-xl border border-line px-4 py-3 font-medium disabled:text-muted/60"
              >
                {sending ? "Posielam…" : "Poslať mame"}
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
