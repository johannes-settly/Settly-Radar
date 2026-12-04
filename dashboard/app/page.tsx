import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { Card, CompanyLink, Meter, Owner, PageHeader, SignalChip, Stat, StatusPill, btn } from "@/components/ledger";
import { NoData } from "@/components/no-data";
import { RadarPlot } from "@/components/radar-plot";
import { SignalCalendar } from "@/components/signal-calendar";
import { loadTables } from "@/lib/db";
import { date, num, score, shortName } from "@/lib/format";
import { accounts, calendar, latestRun, mondayList } from "@/lib/queries";
import { REPS } from "@/lib/transform";
import { toPoint } from "@/lib/view";

const TARGET_NEW = 30;
const TARGET_PROSPECTED = 200;
const TARGET_MEETINGS = 3;

export default function Page() {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-[14px] bg-white/60" />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const loaded = await loadTables();
  const t = loaded.tables;
  const run = latestRun(t);
  if (!run || loaded.error) return <NoData loaded={loaded} />;

  const all = accounts(t, run);
  const list = mondayList(all);
  const s = run.summary as Record<string, number>;
  const market = Number(s.tam ?? t.companies.length);
  const pushedIds = new Set(t.pushes.filter((p) => p.week_of === run.week_of).map((p) => p.company_id));
  const perRep = REPS.map((r) => ({ rep: r, n: list.filter((a) => a.owner === r).length, pushed: list.filter((a) => a.owner === r && pushedIds.has(a.company_id)).length }));
  const radar = all.filter((a) => a.status === "list" || a.status === "reengage").slice(0, 60).map(toPoint);
  const cooldown = all.filter((a) => a.status === "cooldown").length;
  const excluded = all.filter((a) => a.status === "out").length;

  return (
    <div className="grid gap-5">
      <PageHeader
        title={`Week of ${date(run.week_of)}`}
        note={`Run ${run.rules}. ${num(list.length)} companies passed fit, timing and exclusions out of ${num(all.length)} candidates.`}
        actions={
          <Link href="/list" className={btn.primary}>
            Review Monday list <ArrowRight aria-hidden className="size-4" />
          </Link>
        }
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="This week's list" note="Split between the two reps, and what has gone to Amplemarket.">
          <div className="grid gap-4">
            {perRep.map((r) => (
              <Meter key={r.rep} label={r.rep} value={r.pushed} max={Math.max(1, r.n)} detail={`${r.pushed} of ${r.n} pushed`} />
            ))}
          </div>
          <p className="mt-4 text-[12.5px] text-ink-3">
            Owners come from HubSpot where Paul or Mahshad own the company. The rest is split round-robin by rank.
          </p>
        </Card>

        <Card title="Weekly targets" note="What two reps need each week for 21 wins in H1.">
          <div className="grid grid-cols-3 divide-x divide-line">
            <Target value={num(list.length)} of={TARGET_NEW} label="New companies" ok={list.length >= TARGET_NEW} />
            <Target value="n/a" of={TARGET_PROSPECTED} label="Prospected" hint="Count of people contacted; not tracked yet" />
            <Target value="n/a" of={TARGET_MEETINGS} label="Meetings" hint="Needs HubSpot meetings joined" />
          </div>
          <div className="mt-5">
            <Meter label="Candidates with a signal, of the whole market" value={Number(s.with_signal ?? 0)} max={market} detail={`${num(Number(s.with_signal ?? 0))} of ${num(market)}`} />
          </div>
        </Card>
      </div>

      <RadarPlot points={radar} />

      <SignalCalendar
        days={calendar(t, run.week_of)}
        footer={
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Radar runs" value={num(t.runs.length)} />
            <Stat label="In cooldown" value={num(cooldown)} />
            <Stat label="Excluded or out" value={num(excluded)} />
            <Stat label="Live signal types" value={num(t.signal_types.filter((x) => x.live).length)} sub={`of ${t.signal_types.length}`} />
          </div>
        }
      />

      <Card
        title={
          <>
            Monday list <span className="ml-1 font-sans text-[13px] font-normal text-ink-3">Top 10 of {list.length}, by rank</span>
          </>
        }
        action={
          <Link href="/list" className={btn.secondary}>
            Open full list
          </Link>
        }
      >
        <div className="-mx-2 overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-[13px]">
            <thead>
              <tr className="text-left font-display text-[12px] text-ink-3">
                {["#", "Company", "Fit", "Timing", "Priority", "Signals", "Owner", "Status"].map((h) => (
                  <th key={h} className="border-b border-line px-2 pb-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.slice(0, 10).map((a) => (
                <tr key={a.company_id} className="border-b border-row last:border-0">
                  <td className="px-2 py-2.5 font-mono text-[12px] text-ink-3">{a.rank}</td>
                  <td className="max-w-[240px] px-2 py-2.5">
                    <CompanyLink id={a.company.id} name={shortName(a.company.name)} sub={a.company.domain} />
                  </td>
                  <td className="px-2 py-2.5 font-mono text-[12px] tabular">{a.fit}</td>
                  <td className="px-2 py-2.5 font-mono text-[12px] tabular">{score(a.timing)}</td>
                  <td className="px-2 py-2.5">
                    <span className="flex items-center gap-2">
                      <span aria-hidden className="h-1 rounded-full bg-forest" style={{ width: `${Math.round(a.priority * 64)}px` }} />
                      <span className="font-mono text-[12px] tabular">{score(a.priority)}</span>
                    </span>
                  </td>
                  <td className="px-2 py-2.5">
                    <span className="flex flex-wrap gap-1">
                      {[...new Map(a.signals.map((x) => [x.kind, x])).values()].slice(0, 2).map((x) => (
                        <SignalChip key={x.kind} grp={x.grp} title={x.label}>
                          {x.typeName.length > 22 ? x.typeName.split(" ").slice(0, 3).join(" ") : x.typeName}
                        </SignalChip>
                      ))}
                    </span>
                  </td>
                  <td className="px-2 py-2.5">
                    <Owner name={a.owner} suggested={a.owner_source === "round_robin"} />
                  </td>
                  <td className="px-2 py-2.5">
                    <StatusPill status={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Target({ value, of, label, ok, hint }: { value: string; of: number; label: string; ok?: boolean; hint?: string }) {
  return (
    <div className="min-w-0 px-4 first:pl-0" title={hint}>
      <div className="font-display text-[30px] font-medium leading-tight tracking-[-0.03em] tabular">
        <span className={ok ? "text-forest" : undefined}>{value}</span>
        <span className="text-[15px] text-ink-3"> / {of}</span>
      </div>
      <div className="text-[12.5px] text-ink-3">{label}</div>
      {hint ? <div className="text-[11.5px] text-ink-4">{hint}</div> : null}
    </div>
  );
}
