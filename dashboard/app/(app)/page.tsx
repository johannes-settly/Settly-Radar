import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { Change, PageHeader, Stat, btn } from "@/components/ledger";
import { NoData } from "@/components/no-data";
import { RadarPlot } from "@/components/radar-plot";
import { SignalCalendar } from "@/components/signal-calendar";
import { date, isoWeek, num, plural } from "@/lib/format";
import { addDays, buildRadar, readyAt, weekPulse, type Delta, type WeekPulse } from "@/lib/overview";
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
  const ready: Delta = { now: targets.filter((x) => x.state === "ready").length, prev: readyAt(t, addDays(asOf, -7)) };
  const all = accounts(t, run);

  return (
    <div className="grid gap-5">
      <PageHeader
        title={`Calendar week ${isoWeek(asOf)}`}
        note={`${date(pulse.weekOf, false)} to ${date(addDays(pulse.weekOf, 6))}. Latest Radar run ${date(run.week_of)}, rules ${run.rules}.`}
        actions={
          <Link href="/list" className={btn.primary}>
            Open this week&apos;s plan <ArrowRight aria-hidden className="size-4" />
          </Link>
        }
      />

      <ThisWeek pulse={pulse} ready={ready} />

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

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const LONG_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function ThisWeek({ pulse, ready }: { pulse: WeekPulse; ready: Delta }) {
  const today = pulse.days.findIndex((d) => d.date === pulse.asOf);
  const upTo = today === 0 ? "Monday" : `Monday to ${LONG_DAYS[today]}`;
  return (
    <section aria-label="This week" className="card grid overflow-hidden lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="grid gap-5 p-5 sm:grid-cols-[minmax(0,auto)_minmax(0,1fr)] sm:items-end sm:gap-8 sm:p-6">
        <Metric label="New signals" value={pulse.signals.now} delta={pulse.signals} note={`At ${plural(pulse.companies, "company", "companies")}, live signal types only`} />
        <DayBars pulse={pulse} today={today} />
      </div>
      <div className="border-t border-line p-5 sm:p-6 lg:border-t-0 lg:border-l">
        <Metric label="Ready to push" value={ready.now} delta={ready} note="Pass fit, timing and exclusions. Can go to Amplemarket any time." />
      </div>
      <div className="border-t border-line p-5 sm:p-6 lg:border-t-0 lg:border-l">
        <Metric label="Pushed to Amplemarket" value={pulse.pushed.now} delta={pulse.pushed} note="Companies sent as a lead list this week" accent={pulse.pushed.now > 0} />
      </div>
      <p className="border-t border-line bg-row px-5 py-2.5 text-[12px] text-ink-3 sm:px-6 lg:col-span-3">
        Signals and pushes compare {upTo} with the same days last week. Ready compares with last {LONG_DAYS[today]}.
      </p>
    </section>
  );
}

function Metric({ label, value, delta, note, accent }: { label: string; value: number; delta: Delta; note: string; accent?: boolean }) {
  return (
    <div className="min-w-0">
      <h2 className="text-[13px] font-medium text-ink-2">{label}</h2>
      <div className="mt-2.5 flex items-center gap-2.5">
        <span className={cn("font-display text-[34px] font-medium leading-none tracking-[-0.03em] tabular", accent && "text-forest")}>{num(value)}</span>
        <Change now={delta.now} prev={delta.prev} />
      </div>
      <p className="mt-2.5 max-w-[32ch] text-pretty text-[12px] leading-snug text-ink-4">{note}</p>
    </div>
  );
}

function DayBars({ pulse, today }: { pulse: WeekPulse; today: number }) {
  const max = Math.max(1, ...pulse.days.flatMap((d) => [d.now ?? 0, d.prev]));
  const h = (n: number) => (n ? `${Math.max(4, (n / max) * 100)}%` : "0%");
  return (
    <figure className="min-w-0">
      <div className="flex h-[76px] items-stretch gap-1.5" role="img" aria-label={pulse.days.map((d, i) => `${WEEKDAYS[i]}: ${d.now ?? "not yet"} this week, ${d.prev} last week`).join("; ")}>
        {pulse.days.map((d, i) => (
          <div key={d.date} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <div className="flex w-full flex-1 items-end justify-center gap-[3px] border-b border-line">
              <span className="w-[7px] rounded-t-[2px] bg-ink-4/35" style={{ height: h(d.prev) }} />
              <span className={cn("w-[7px] rounded-t-[2px]", d.now == null ? "bg-transparent" : "bg-forest")} style={{ height: h(d.now ?? 0) }} />
            </div>
            <span className={cn("font-mono text-[10.5px]", i === today ? "font-semibold text-ink" : "text-ink-4")}>{WEEKDAYS[i].slice(0, 2)}</span>
          </div>
        ))}
      </div>
      <figcaption className="mt-2 flex gap-3.5 text-[11.5px] text-ink-3">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-[2px] bg-forest" />
          This week
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-2 rounded-[2px] bg-ink-4/35" />
          Last week
        </span>
      </figcaption>
    </figure>
  );
}
