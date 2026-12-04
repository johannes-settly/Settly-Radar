import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ledger";
import { NoData } from "@/components/no-data";
import { RepPlanCard } from "@/components/rep-plan";
import { date, num } from "@/lib/format";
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
  const { loaded, plan, run } = await loadPlan(today());
  if (!plan || !run) return <NoData loaded={loaded} />;
  const total = plan.reps.reduce((n, r) => n + r.items.length, 0);

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Monday list"
        note={
          <>
            Week of {date(plan.weekOf)}: {num(total)} of {num(plan.target * plan.reps.length)} companies planned. Each rep gets {plan.target}: the Duo sequences they started this week, then Radar signal picks, then
            the best-fitting backlog. Customers, open deals, exclusions, cooldowns and anything pushed in the last 90 days stay out.
            {plan.capped ? ` ${plan.capped} signal picks held back by a weekly cap (Signal setup).` : ""} Radar run of {date(run.week_of)}.
          </>
        }
      />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {plan.reps.map((rep) => (
          <RepPlanCard key={rep.owner} rep={rep} target={plan.target} />
        ))}
      </div>
    </div>
  );
}
