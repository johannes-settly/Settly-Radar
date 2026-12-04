import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { Card, Owner, PageHeader, Stat, btn } from "@/components/ledger";
import { NoData } from "@/components/no-data";
import { RadarPlot } from "@/components/radar-plot";
import { SignalCalendar } from "@/components/signal-calendar";
import type { Lane } from "@/lib/backfill";
import { date, num } from "@/lib/format";
import { SECTOR_META, buildRadar, signalsByWeek, weekFlow, type FlowStep, type SectorWeek } from "@/lib/overview";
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

const LANES: { lane: Lane; label: string; bar: string; dot: string }[] = [
  { lane: "duo", label: "Duo", bar: "bg-duo", dot: "bg-duo" },
  { lane: "signal", label: "Signal", bar: "bg-forest", dot: "bg-forest" },
  { lane: "backfill", label: "Backfill", bar: "bg-shell-deep", dot: "bg-ink-4" },
];

async function Overview() {
  await connection();
  const asOf = today();
  const { loaded, run, plan, targets } = await loadPlan(asOf);
  if (!run || !plan || !targets) return <NoData loaded={loaded} />;
  const t = loaded.tables;

  const radar = buildRadar(t, targets, plan, asOf);
  const flow = weekFlow(t, targets, plan, asOf);
  const sectors = signalsByWeek(t, asOf);
  const all = accounts(t, run);
  const planned = plan.reps.reduce((n, r) => n + r.items.length, 0);

  return (
    <div className="grid gap-5">
      <PageHeader
        title={`Week of ${date(plan.weekOf)}`}
        note={`${num(planned)} of ${num(plan.target * plan.reps.length)} companies planned for ${plan.reps.map((r) => r.owner).join(" and ")}. Latest Radar run ${date(run.week_of)}, rules ${run.rules}.`}
        actions={
          <Link href="/list" className={btn.primary}>
            Open this week&apos;s plan <ArrowRight aria-hidden className="size-4" />
          </Link>
        }
      />

      <Flow steps={flow} />

      <RadarPlot data={radar} reps={plan.reps.map((r) => r.owner)} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Card
          title="This week per rep"
          note={`${plan.target} companies each. Duo sequences count first, then Radar signals, then backfill by fit.`}
          action={
            <Link href="/list" className={btn.secondary}>
              Review
            </Link>
          }
        >
          <ul className="grid gap-5">
            {plan.reps.map((r) => {
              const pushed = r.items.filter((i) => i.pushed).length;
              return (
                <li key={r.owner} className="grid gap-2.5">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <Owner name={r.owner} />
                    <span className="font-display text-[22px] font-medium leading-none tracking-[-0.02em] tabular">
                      {num(r.items.length)}
                      <span className="text-[14px] text-ink-4"> / {plan.target}</span>
                    </span>
                  </div>
                  <div className="flex h-2 overflow-hidden rounded-full bg-row" aria-hidden>
                    {LANES.map((l) => (
                      <span key={l.lane} className={cn("h-full", l.bar)} style={{ width: `${(r.counts[l.lane] / plan.target) * 100}%` }} />
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-ink-3">
                    {LANES.map((l) => (
                      <span key={l.lane} className="inline-flex items-center gap-1.5">
                        <span aria-hidden className={cn("size-1.5 rounded-full", l.dot)} />
                        {l.label} <span className="font-mono tabular text-ink-2">{r.counts[l.lane]}</span>
                      </span>
                    ))}
                    <span className={cn("ml-auto", pushed ? "text-forest-mid" : r.gap ? "text-amber" : "text-ink-4")}>
                      {pushed ? `${pushed} pushed to Amplemarket` : r.gap ? `${r.gap} short of ${plan.target}` : "Nothing pushed yet"}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <SignalsThisWeek rows={sectors} />
      </div>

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

function Flow({ steps }: { steps: FlowStep[] }) {
  return (
    <section aria-label="This week so far" className="card overflow-hidden">
      <ol className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-5">
        {steps.map((s, i) => (
          <li key={s.key} className="relative min-w-0 bg-white px-5 py-4">
            <div className="flex items-center gap-2 text-[12.5px] text-ink-3">
              <span className="font-mono text-[10.5px] text-ink-4">{i + 1}</span>
              {s.label}
            </div>
            <div className={cn("mt-1.5 font-display text-[28px] font-medium leading-none tracking-[-0.03em] tabular", s.key === "pushed" && s.value ? "text-forest" : undefined)}>{num(s.value)}</div>
            <p className="mt-1.5 text-pretty text-[11.5px] leading-snug text-ink-4">{s.note}</p>
          </li>
        ))}
        <li aria-hidden className="bg-white lg:hidden" />
      </ol>
    </section>
  );
}

function SignalsThisWeek({ rows }: { rows: SectorWeek[] }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.now, r.prev]));
  const total = rows.reduce((n, r) => n + r.now, 0);
  const prev = rows.reduce((n, r) => n + r.prev, 0);
  return (
    <Card
      title={
        <>
          Signals this week <span className="ml-1 font-sans text-[13px] font-normal text-ink-3">Live types, since Monday</span>
        </>
      }
      action={
        <Link href="/signals" className={btn.secondary}>
          All signals
        </Link>
      }
    >
      <div className="mb-4 flex items-baseline gap-3">
        <span className="font-display text-[34px] font-medium leading-none tracking-[-0.03em] tabular">{num(total)}</span>
        <span className="text-[12.5px] text-ink-3">{num(prev)} in all of last week</span>
      </div>
      <ul className="grid gap-3.5">
        {rows.map((r) => {
          const m = SECTOR_META[r.sector];
          const diff = r.now - r.prev;
          return (
            <li key={r.sector} className="grid grid-cols-[96px_minmax(0,1fr)_88px] items-center gap-3 text-[12.5px]">
              <span className="inline-flex items-center gap-2 text-ink-2">
                <span aria-hidden className="size-2 rounded-full" style={{ background: m.color }} />
                {m.label}
              </span>
              <span className="relative h-2 rounded-full bg-row">
                <span aria-hidden className="absolute inset-y-0 left-0 rounded-full opacity-25" style={{ width: `${(r.prev / max) * 100}%`, background: m.color }} />
                <span aria-hidden className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(r.now / max) * 100}%`, background: m.color }} />
              </span>
              <span className="text-right font-mono tabular">
                <span className="text-ink">{num(r.now)}</span>
                <span className="ml-2 text-[11px] text-ink-4">{r.prev ? `${diff > 0 ? "+" : ""}${num(diff)}` : r.now ? "new" : ""}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-[12px] text-ink-4">The light bar is last week. Last week is a full week; this week counts only the days so far.</p>
    </Card>
  );
}
