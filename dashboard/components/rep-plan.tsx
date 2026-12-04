"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Send, X } from "lucide-react";
import { previewPush, pushRep, type PushPreview, type PushResult } from "@/app/(app)/list/actions";
import { btn, Owner } from "@/components/ledger";
import type { Lane, RepPlan } from "@/lib/backfill";
import { num } from "@/lib/format";
import { cn } from "@/lib/utils";

const LANE: Record<Lane, { label: string; bar: string; dot: string; note: string }> = {
  duo: { label: "Duo", bar: "bg-duo", dot: "bg-duo", note: "Sequences the rep started from a Duo pick this week" },
  signal: { label: "Radar signal", bar: "bg-forest", dot: "bg-forest", note: "Ready companies with a fresh Radar signal, best score first" },
  backfill: { label: "Backfill", bar: "bg-shell-deep", dot: "bg-ink-4", note: "Best-fitting backlog companies with no signal yet" },
};
const LANES: Lane[] = ["duo", "signal", "backfill"];

function PushControl({ owner, left }: { owner: string; left: number }) {
  const [preview, setPreview] = useState<PushPreview | null>(null);
  const [result, setResult] = useState<PushResult | null>(null);
  const [pending, start] = useTransition();

  if (!left && !result) return <p className="text-[12.5px] text-ink-3">Everything for this week is in Amplemarket.</p>;
  if (result)
    return (
      <p role="status" className={cn("text-[12.5px]", result.ok ? "text-forest-mid" : "text-red")}>
        {result.ok
          ? `Sent ${result.sent} companies (${result.leads} HR contacts) to “${result.listName}”.${result.noPeople ? ` ${result.noPeople} had no HR contact in Amplemarket and stay in the plan.` : ""}`
          : result.error}
      </p>
    );
  if (preview?.ok)
    return (
      <div role="status" className="flex flex-wrap items-center gap-2 rounded-[10px] bg-row px-3 py-2 text-[12.5px] text-ink-2">
        <span className="min-w-0 flex-1">
          {preview.companies} companies ({preview.signal} signal, {preview.backfill} backfill) into “{preview.listName}”, up to {preview.perCompany} HR contacts each.
        </span>
        <button type="button" disabled={pending} className={btn.primary} onClick={() => start(async () => setResult(await pushRep(owner)))}>
          {pending ? "Finding HR contacts…" : "Create lead list"}
        </button>
        {!pending ? (
          <button type="button" aria-label="Cancel" className="press rounded-md p-1 text-ink-3 hover:bg-white" onClick={() => setPreview(null)}>
            <X className="size-4" />
          </button>
        ) : null}
      </div>
    );
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={pending} className={btn.primary} onClick={() => start(async () => setPreview(await previewPush(owner)))}>
        <Send aria-hidden className="size-4" />
        {pending ? "Checking…" : `Push ${left} to Amplemarket`}
      </button>
      {preview && !preview.ok ? <span className="text-[12.5px] text-red">{preview.error}</span> : null}
    </div>
  );
}

export function RepPlanCard({ rep, target }: { rep: RepPlan; target: number }) {
  const [lane, setLane] = useState<Lane | "all">("all");
  const shown = rep.items.filter((i) => lane === "all" || i.lane === lane);
  const pushed = rep.items.filter((i) => i.pushed).length;

  return (
    <section className="card grid min-w-0 content-start gap-4 p-4 sm:p-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Owner name={rep.owner} />
          <p className="mt-2 font-display text-[28px] font-medium leading-none tracking-[-0.02em] tabular">
            {num(rep.items.length)}
            <span className="text-[16px] text-ink-4"> / {target}</span>
          </p>
        </div>
        <p className={cn("text-right text-[12.5px]", rep.gap ? "text-amber" : "text-ink-3")}>
          {rep.gap ? `${rep.gap} short: not enough eligible companies` : "Full for this week"}
          <span className="block text-ink-4">{pushed ? `${pushed} already pushed this week` : "Nothing pushed yet this week"}</span>
        </p>
      </header>

      <div className="flex h-2.5 overflow-hidden rounded-full bg-row" aria-hidden>
        {LANES.map((l) => (
          <span key={l} className={cn("h-full", LANE[l].bar)} style={{ width: `${(rep.counts[l] / target) * 100}%` }} />
        ))}
      </div>
      <div role="group" aria-label="Lane" className="flex flex-wrap gap-1.5">
        {(["all", ...LANES] as const).map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={lane === l}
            title={l === "all" ? undefined : LANE[l].note}
            onClick={() => setLane(l)}
            className={cn("press inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium", lane === l ? "bg-strong text-white" : "bg-row text-ink-2 hover:text-ink")}
          >
            {l !== "all" ? <span aria-hidden className={cn("size-1.5 rounded-full", lane === l ? "bg-white" : LANE[l].dot)} /> : null}
            {l === "all" ? "All" : LANE[l].label}
            <span className={cn("tabular", lane === l ? "text-white/70" : "text-ink-4")}>{l === "all" ? rep.items.length : rep.counts[l]}</span>
          </button>
        ))}
      </div>

      <PushControl owner={rep.owner} left={rep.toPush.length} />

      <ol className="-mx-1 max-h-[560px] overflow-y-auto border-t border-row">
        {shown.map((i, n) => (
          <li key={i.id} className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-start gap-2 border-b border-row px-1 py-2 last:border-0">
            <span className="pt-0.5 font-mono text-[11px] text-ink-4 tabular">{n + 1}</span>
            <span className="min-w-0">
              <Link href={`/companies/${encodeURIComponent(i.id)}`} className="flex items-center gap-1.5 hover:text-forest">
                <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", LANE[i.lane].dot)} />
                <span className="truncate font-display text-[13.5px] font-semibold">{i.name}</span>
                {i.pushed ? <span className="shrink-0 rounded-[5px] bg-forest-soft px-1.5 py-px text-[10.5px] font-semibold text-forest-mid">Pushed</span> : null}
              </Link>
              <span className="block truncate text-[12px] text-ink-3" title={i.why}>
                {i.why}
              </span>
            </span>
            <span className="pt-0.5 text-right font-mono text-[11.5px] text-ink-3 tabular">{i.lane === "signal" ? i.score.toFixed(2) : i.fit != null ? `fit ${i.fit}` : ""}</span>
          </li>
        ))}
        {!shown.length ? <li className="py-8 text-center text-[13px] text-ink-3">Nothing in this lane.</li> : null}
      </ol>
    </section>
  );
}
