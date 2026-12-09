import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { Change, PageHeader, Stat, btn } from "@/components/ledger";
import { NoData } from "@/components/no-data";
import { RadarPlot } from "@/components/radar-plot";
import { SignalCalendar } from "@/components/signal-calendar";
import { date, num, plural } from "@/lib/format";
import { addDays, buildRadar, weekPulse } from "@/lib/overview";
import { sundayRun, type Pair, type SundayRow, type SundayRun } from "@/lib/sunday";
import { accounts, calendar } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { loadPlan, today } from "./list/plan";

export default function Page() {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-[14px] bg-white/60" />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  await connection();
  const asOf = today();
  const { loaded, run, plan, targets } = await loadPlan(asOf);
  if (!run || !plan || !targets) return <NoData loaded={loaded} />;
  const t = loaded.tables;

  const radar = buildRadar(t, targets, plan, asOf);
  const pulse = weekPulse(t, asOf);
  const sunday = sundayRun(t, new Date());
  const all = accounts(t, run);

  return (
    <div className="grid gap-5">
      <PageHeader
        title={`Sunday run, ${date(sunday.sunday, false)}`}
        note={`What Radar caught and sent to Duo at 10:00, compared with ${date(sunday.prevSunday, false)}. Next run Sunday ${date(addDays(sunday.sunday, 7), false)}.`}
        actions={
          <Link href="/list" className={btn.primary}>
            Open this week&apos;s plan <ArrowRight aria-hidden className="size-4" />
          </Link>
        }
      />

      <LastSunday run={sunday} />

      <RadarPlot data={radar} reps={plan.reps.map((r) => r.owner)} week={pulse} />

      <SignalCalendar
        days={calendar(t, asOf)}
        footer={
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Radar runs" value={num(t.runs.length)} />
            <Stat label="In cooldown" value={num(all.filter((a) => a.status === "cooldown").length)} />
            <Stat label="Excluded or out" value={num(all.filter((a) => a.status === "out").length)} />
            <Stat label="Live signal types" value={num(t.signal_types.filter((x) => x.live).length)} sub={`of ${t.signal_types.length}`} />
          </div>
        }
      />
    </div>
  );
}

const RESULT: Record<NonNullable<SundayRow["status"]> | "none", [string, string]> = {
  sent: ["Sent", "text-forest-deep bg-forest-soft"],
  nothing_new: ["Nothing new", "text-ink-3 bg-row"],
  not_enriched: ["Waiting for data", "text-amber bg-amber-soft"],
  not_connected: ["No webhook", "text-red bg-red-soft"],
  off: ["Switched off", "text-ink-3 bg-row"],
  error: ["Failed", "text-red bg-red-soft"],
  none: ["No record", "text-ink-3 bg-white ring-1 ring-inset ring-line"],
};

function LastSunday({ run }: { run: SundayRun }) {
  return (
    <section aria-label="Last Sunday's run" className="card overflow-hidden">
      <div className="grid sm:grid-cols-3">
        <Metric label="Signals caught" value={run.caught} note="New signals found in the week up to Sunday's run" />
        <Metric label="Sent to Duo" value={run.sent} note={run.waiting ? `${plural(run.waiting, "company", "companies")} held back: no domain or headcount yet` : "Companies sent to the Settly agents in Duo"} accent={run.sent.now > 0} className="border-t border-line sm:border-t-0 sm:border-l" />
        <Metric label="Started in Duo" value={run.started} note="Duo sequences created that week, as of the last Amplemarket sync" className="border-t border-line sm:border-t-0 sm:border-l" />
      </div>

      <div className="overflow-x-auto border-t border-line">
        <table className="w-full min-w-[680px] text-[13px]">
          <caption className="sr-only">Each signal in Sunday&apos;s run, compared with the Sunday before</caption>
          <thead>
            <tr className="text-left font-display text-[12px] text-ink-3">
              <th scope="col" className="px-5 pt-4 pb-2 font-medium sm:pl-6">Signal</th>
              <th scope="col" className="px-2 pt-4 pb-2 font-medium">Caught</th>
              <th scope="col" className="px-2 pt-4 pb-2 font-medium">Sent to Duo</th>
              <th scope="col" className="px-5 pt-4 pb-2 font-medium sm:pr-6">Result</th>
            </tr>
          </thead>
          <tbody>
            {run.rows.map((r) => (
              <tr key={r.code} className="border-t border-row align-top">
                <th scope="row" className="px-5 py-2.5 text-left font-normal sm:pl-6">
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="font-mono text-[11.5px] text-ink-4">{r.code}</span>
                    <span className="text-ink-2">{r.name}</span>
                  </span>
                </th>
                <PairCell value={r.caught} />
                <PairCell value={r.sent} muted={!r.agent} />
                <td className="px-5 py-2.5 sm:pr-6">
                  <Result row={r} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="border-t border-line bg-row px-5 py-2.5 text-pretty text-[12px] text-ink-3 sm:px-6">
        {run.recorded
          ? `Each week runs from the Sunday before, 11:00, to this Sunday, 11:00 (Amsterdam). Percentages compare with ${date(run.prevSunday, false)}.`
          : "This Sunday has no run record, so results are missing. Every Sunday run is recorded from the next one on."}
      </p>
    </section>
  );
}

function PairCell({ value, muted }: { value: Pair; muted?: boolean }) {
  if (muted) return <td className="px-2 py-2.5 text-[12px] text-ink-4">Not sent to Duo</td>;
  return (
    <td className="px-2 py-2.5">
      <span className="inline-flex items-center gap-2">
        <span className="w-[4ch] font-mono tabular text-ink">{num(value.now)}</span>
        <Change now={value.now} prev={value.prev} />
      </span>
    </td>
  );
}

function Result({ row }: { row: SundayRow }) {
  const [label, tone] = RESULT[row.status ?? "none"];
  const detail = row.waiting ? `${plural(row.waiting, "company", "companies")} held back: no domain or headcount` : row.note;
  return (
    <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
      <span className={cn("inline-flex whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11px] font-semibold", tone)}>{label}</span>
      {detail ? <span className="max-w-[46ch] text-pretty text-[12px] leading-snug text-ink-3">{detail}</span> : null}
    </span>
  );
}

function Metric({ label, value, note, accent, className }: { label: string; value: Pair; note: string; accent?: boolean; className?: string }) {
  return (
    <div className={cn("min-w-0 p-5 sm:p-6", className)}>
      <h2 className="text-[13px] font-medium text-ink-2">{label}</h2>
      <div className="mt-2.5 flex items-center gap-2.5">
        <span className={cn("font-display text-[34px] font-medium leading-none tracking-[-0.03em] tabular", accent && "text-forest")}>{num(value.now)}</span>
        <Change now={value.now} prev={value.prev} />
      </div>
      <p className="mt-2.5 max-w-[32ch] text-pretty text-[12px] leading-snug text-ink-4">{note}</p>
    </div>
  );
}
