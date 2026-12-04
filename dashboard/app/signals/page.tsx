import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ledger";
import { NoData } from "@/components/no-data";
import { SignalFeed, type FeedItem } from "@/components/signal-feed";
import { loadTables } from "@/lib/db";
import { date, shortName } from "@/lib/format";
import { latestRun, typeIndex, weigh } from "@/lib/queries";

export const metadata: Metadata = { title: "Signals" };

export default function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-[14px] bg-white/60" />}>
      <Signals searchParams={searchParams} />
    </Suspense>
  );
}

async function Signals({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const loaded = await loadTables();
  const t = loaded.tables;
  const run = latestRun(t);
  if (!run || loaded.error) return <NoData loaded={loaded} />;
  const types = typeIndex(t);
  const companies = new Map(t.companies.map((c) => [c.id, c]));
  const status = new Map(t.run_rows.filter((r) => r.run_id === run.id).map((r) => [r.company_id, r.status]));

  const items: FeedItem[] = t.signals
    .map((s) => {
      const w = weigh(s, run.week_of, types);
      return {
        id: s.id,
        date: s.detected_at,
        code: w.code,
        type: w.typeName,
        grp: w.grp,
        label: s.label,
        url: s.source_url,
        weight: w.weight,
        companyId: s.company_id,
        company: shortName(companies.get(s.company_id)?.name ?? s.company_id),
        status: status.get(s.company_id) ?? null,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.weight - a.weight);

  const counts = new Map<string, number>();
  for (const i of items) if (i.code) counts.set(i.code, (counts.get(i.code) ?? 0) + 1);
  const typeList = t.signal_types.filter((x) => counts.has(x.code)).map((x) => ({ code: x.code, name: x.name, n: counts.get(x.code)! }));

  return (
    <div className="grid gap-5">
      <PageHeader title="Signals" note={`Everything the Radar detected, newest first. Weights are as of the run on ${date(run.week_of)}.`} />
      <SignalFeed key={type ?? "all"} items={items} types={typeList} initial={type} />
    </div>
  );
}
