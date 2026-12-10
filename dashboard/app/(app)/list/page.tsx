import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ledger";
import { MondayBoard } from "@/components/monday-board";
import { NoData } from "@/components/no-data";
import { RepSettings } from "@/components/rep-settings";
import { SyncButton } from "@/components/sync-button";
import { date } from "@/lib/format";
import { config } from "@/lib/push";
import { loadPlan, today } from "./plan";

export const metadata: Metadata = { title: "Monday list" };

export default function Page() {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-[14px] bg-white/60" />}>
      <MondayList />
    </Suspense>
  );
}

async function MondayList() {
  await connection();
  const { loaded, plan, run, reps } = await loadPlan(today());
  if (!plan || !run) return <NoData loaded={loaded} />;
  const lastSync = loaded.tables.amplemarket_sequences.reduce<string | null>((m, s) => (!m || s.synced_at > m ? s.synced_at : m), null);

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Monday list"
        note={
          <>
            Week of {date(plan.weekOf)}. Each rep should get their weekly target of new companies into the pipeline, Duo and Radar together. Sync Amplemarket first so the Duo count is current, then pick a rep
            in the list below, check the selection and push. Nothing goes to Amplemarket until you confirm.
            {plan.capped ? ` ${plan.capped} signal picks are not ticked because of a weekly cap (Signal setup).` : ""} Radar run of {date(run.week_of)}.
          </>
        }
        actions={<SyncButton lastSync={lastSync} />}
      />
      <MondayBoard key={plan.weekOf} reps={plan.reps} queue={plan.queue} perCompany={config().perCompany} />
      <RepSettings rows={reps.rows} editable={reps.editable} />
    </div>
  );
}
