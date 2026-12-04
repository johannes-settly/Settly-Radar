import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, ORIGIN_LABEL, PageHeader } from "@/components/ledger";
import { CompanyTable, type CompanyItem } from "@/components/company-table";
import { NoData } from "@/components/no-data";
import { loadTables } from "@/lib/db";
import { date, num, shortName } from "@/lib/format";
import { PROVINCES, SIZE_BANDS, accounts, countBy, latestRun, sizeBand } from "@/lib/queries";

export const metadata: Metadata = { title: "Companies" };

export default function Page() {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-[14px] bg-white/60" />}>
      <Companies />
    </Suspense>
  );
}

async function Companies() {
  const loaded = await loadTables();
  const t = loaded.tables;
  const run = latestRun(t);
  if (!run || loaded.error) return <NoData loaded={loaded} />;
  const s = run.summary as Record<string, number>;
  const all = accounts(t, run);
  const list = all.filter((a) => a.rank != null).length;

  const funnel = [
    { label: "In the Radar", n: t.companies.length, note: "IND register, ICP workbook and signals" },
    { label: "Market after filters", n: Number(s.tam ?? 0), note: "Foreign legal form, education and staffing removed" },
    { label: "Candidates this week", n: all.length, note: "Checked for signals and HubSpot history" },
    { label: "With a fresh signal", n: Number(s.with_signal ?? 0), note: "At least one signal that still carries weight" },
    { label: "On the Monday list", n: list, note: "After exclusions, cooldown and running attempts" },
  ];
  const fmax = Math.max(...funnel.map((f) => f.n), 1);

  const province = countBy(all, (a) => a.company.province ?? "Unknown");
  const size = countBy(all, (a) => sizeBand(a.company.employees));
  const origin = countBy(
    t.companies.flatMap((c) => c.origins),
    (o) => ORIGIN_LABEL[o] ?? o,
  );

  const inRun = new Set(all.map((a) => a.company_id));
  const items: CompanyItem[] = [
    ...all.map((a) => ({
      id: a.company.id,
      name: shortName(a.company.name),
      domain: a.company.domain,
      city: a.company.city,
      employees: a.company.employees,
      origins: a.company.origins,
      status: a.status,
      priority: Number(a.priority),
      fit: a.fit,
    })),
    ...t.companies
      .filter((c) => !inRun.has(c.id))
      .map((c) => ({ id: c.id, name: shortName(c.name), domain: c.domain, city: c.city, employees: c.employees, origins: c.origins, status: "none" as const, priority: null, fit: null }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  ];

  return (
    <div className="grid gap-5">
      <PageHeader title="Companies" note={`Is the market big enough for 200 prospected a week? Run of ${date(run.week_of)}.`} />

      <Card title="From market to Monday list" note="Each step narrows the one above it.">
        <ol className="grid gap-3">
          {funnel.map((f) => (
            <li key={f.label} className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[220px_minmax(0,1fr)_80px]">
              <div className="min-w-0">
                <div className="text-[13.5px] font-medium">{f.label}</div>
                <div className="text-[12px] text-ink-3">{f.note}</div>
              </div>
              <div className="h-3 rounded-full bg-row">
                <div className="meter-fill h-3 rounded-full" style={{ width: `${Math.max(0.8, (f.n / fmax) * 100)}%` }} />
              </div>
              <div className="font-mono text-[13px] tabular sm:text-right">{num(f.n)}</div>
            </li>
          ))}
        </ol>
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        <Breakdown title="By province" note="Candidates this week" rows={[...PROVINCES, "Unknown"].map((p) => [p, province.get(p) ?? 0])} />
        <Breakdown title="By staff" note="Candidates this week" rows={SIZE_BANDS.map((b) => [b, size.get(b) ?? 0])} />
        <Breakdown title="Found via" note="All companies; one can come from several sources" rows={[...origin.entries()].sort((a, b) => b[1] - a[1])} />
      </div>

      <CompanyTable items={items} />
    </div>
  );
}

function Breakdown({ title, note, rows }: { title: string; note: string; rows: [string, number][] }) {
  const max = Math.max(...rows.map((r) => r[1]), 1);
  return (
    <Card title={title} note={note}>
      <ul className="grid gap-2">
        {rows.map(([label, n]) => (
          <li key={label} className="grid grid-cols-[120px_minmax(0,1fr)_44px] items-center gap-3 text-[12.5px]">
            <span className={label === "Unknown" ? "truncate text-ink-3" : "truncate text-ink-2"}>{label}</span>
            <span className="h-2 rounded-full">
              <span className={label === "Unknown" ? "block h-2 rounded-full bg-shell-deep" : "block h-2 rounded-full bg-forest"} style={{ width: `${Math.max(n ? 2 : 0, (n / max) * 100)}%` }} />
            </span>
            <span className="text-right font-mono text-[11.5px] text-ink-3 tabular">{num(n)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
