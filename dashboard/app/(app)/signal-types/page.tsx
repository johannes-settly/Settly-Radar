import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ledger";
import { NoData } from "@/components/no-data";
import { SignalSetup } from "@/components/signal-setup";
import { loadTables } from "@/lib/db";
import { date, num } from "@/lib/format";
import { latestRun } from "@/lib/queries";
import { configReady, signalConfigs } from "@/lib/signal-config";
import { stageOf } from "@/lib/signal-stage";

export const metadata: Metadata = { title: "Signal setup" };

export default function Page() {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-[14px] bg-white/60" />}>
      <Setup />
    </Suspense>
  );
}

async function Setup() {
  const loaded = await loadTables();
  const t = loaded.tables;
  const run = latestRun(t);
  if (!run || loaded.error) return <NoData loaded={loaded} />;
  const configs = signalConfigs(t, run);
  const custom = configs.filter((c) => c.lane === "custom");
  const live = custom.filter((c) => stageOf(c) === "live");
  const agents = new Map(custom.filter((c) => c.duo).map((c) => [c.duo!.name, c.duo!.connected]));
  const connected = [...agents.values()].filter(Boolean).length;
  const found = custom.reduce((n, c) => n + c.hitsLastRun, 0);

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Signal setup"
        note={
          <>
            What the Radar looks for, where it looks, and how much each signal counts. Changes apply from the next weekly run. Last run: week of{" "}
            {date(run.week_of)}, {num(found)} detections.
          </>
        }
      />
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-line bg-line sm:grid-cols-4">
        {[
          ["Live in Amplemarket", `${live.length} of ${custom.length}`],
          ["Detections, last run", num(found)],
          ["Detections, all time", num(custom.reduce((n, c) => n + c.hitsTotal, 0))],
          ["Duo agents connected", `${connected} of ${agents.size}`],
        ].map(([k, v]) => (
          <div key={k} className="bg-white px-4 py-3">
            <dt className="text-[12px] text-ink-3">{k}</dt>
            <dd className="mt-0.5 font-display text-[19px] font-medium tracking-[-0.02em] tabular text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <SignalSetup configs={configs} canSave={configReady(t)} />
    </div>
  );
}
