import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ledger";
import { ListTable } from "@/components/list-table";
import { NoData } from "@/components/no-data";
import { PushButton } from "@/components/push-button";
import { loadTables } from "@/lib/db";
import { date } from "@/lib/format";
import { accounts, latestRun, mondayList } from "@/lib/queries";
import { toListItem } from "@/lib/view";

export const metadata: Metadata = { title: "Monday list" };

export default function Page() {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-[14px] bg-white/60" />}>
      <MondayList />
    </Suspense>
  );
}

async function MondayList() {
  const loaded = await loadTables();
  const run = latestRun(loaded.tables);
  if (!run || loaded.error) return <NoData loaded={loaded} />;
  const lastPush = new Map<string, string>();
  for (const p of loaded.tables.pushes) if ((lastPush.get(p.company_id) ?? "") < p.pushed_at) lastPush.set(p.company_id, p.pushed_at);
  const items = mondayList(accounts(loaded.tables, run)).map((a) => toListItem(a, lastPush.get(a.company_id) ?? null));

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Monday list"
        note={`Week of ${date(run.week_of)}. Ranked by priority (fit × timing) after customers, open deals, cooldowns and running attempts are taken out.`}
        actions={<PushButton />}
      />
      <ListTable items={items} />
    </div>
  );
}
