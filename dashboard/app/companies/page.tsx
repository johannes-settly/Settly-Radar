import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ledger";
import { NoData } from "@/components/no-data";
import { SyncButton } from "@/components/sync-button";
import { TargetTable, type TableParams } from "@/components/target-table";
import { loadTables } from "@/lib/db";
import { date, num } from "@/lib/format";
import { latestRun } from "@/lib/queries";
import { BOTH_BOOST, PAGE, buildTargets, filterTargets, type TargetFilter, type TargetSortKey } from "@/lib/targets";

export const metadata: Metadata = { title: "Companies" };

type Search = Promise<Record<string, string | string[] | undefined>>;

const SORT_KEYS: TargetSortKey[] = ["name", "city", "employees", "source", "latest", "score", "owner", "state"];
const one = (v: string | string[] | undefined) => ((Array.isArray(v) ? v[0] : v) ?? "").slice(0, 80);

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-[14px] bg-white/60" />}>
      <Companies searchParams={searchParams} />
    </Suspense>
  );
}

async function Companies({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const loaded = await loadTables();
  const t = loaded.tables;
  const run = latestRun(t);
  if (!run || loaded.error) return <NoData loaded={loaded} />;

  const lastSync = t.amplemarket_sequences.reduce<string | null>((m, s) => (!m || s.synced_at > m ? s.synced_at : m), null);
  const asOf = [run.week_of, lastSync?.slice(0, 10) ?? ""].sort().at(-1)!;
  const all = buildTargets(t, run, asOf);

  const sort = SORT_KEYS.find((k) => k === one(sp.sort)) ?? "score";
  const params: Omit<TableParams, "page"> = {
    q: one(sp.q),
    city: one(sp.city),
    source: one(sp.source),
    owner: one(sp.owner),
    state: one(sp.state),
    sort,
    desc: one(sp.dir) !== "asc",
  };
  const filtered = filterTargets(all, params as TargetFilter);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const page = Math.min(pages - 1, Math.max(0, (parseInt(one(sp.page), 10) || 1) - 1));
  const withSignal = all.filter((x) => x.source !== "none").length;

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Companies"
        note={`All ${num(all.length)} companies in the backlog, ${num(withSignal)} with a signal from the Radar or Amplemarket Duo. Score is fit × timing, +${BOTH_BOOST} when both flag a company. Run of ${date(run.week_of)}.`}
        actions={<SyncButton lastSync={lastSync} />}
      />
      <TargetTable rows={filtered.slice(page * PAGE, page * PAGE + PAGE)} total={filtered.length} params={{ ...params, page }} />
    </div>
  );
}
