"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { ChevronDown, EyeOff, Send, X } from "lucide-react";
import { pushCompanies, skipCompany, type PushResult } from "@/app/(app)/list/actions";
import { btn, Owner } from "@/components/ledger";
import type { Lane, PlanItem, QueueItem, RepPlan } from "@/lib/backfill";
import { num } from "@/lib/format";
import { cn } from "@/lib/utils";

type Filter = "all" | "picked" | "signal" | "backfill";

const DOT: Record<Lane, string> = { duo: "bg-duo", signal: "bg-forest", backfill: "bg-ink-4" };
const HATCH = "bg-[repeating-linear-gradient(135deg,var(--duo)_0_2px,transparent_2px_5px)]";

const draftOf = (queue: QueueItem[], owner: string) => new Set(queue.filter((i) => i.draft && i.owner === owner).map((i) => i.id));

export function MondayBoard({ reps, queue, perCompany }: { reps: RepPlan[]; queue: QueueItem[]; perCompany: number }) {
  const first = reps.find((r) => r.recommended > 0)?.owner ?? reps[0]?.owner ?? "";
  const [to, setTo] = useState(first);
  const [picked, setPicked] = useState<Set<string>>(() => draftOf(queue, first));
  const [touched, setTouched] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const [filter, setFilter] = useState<Filter>("all");
  const [skipError, setSkipError] = useState<string | null>(null);
  const [, startSkip] = useTransition();

  const live = useMemo(() => queue.filter((i) => !hidden.has(i.id)), [queue, hidden]);
  const selected = live.filter((i) => picked.has(i.id));
  const shown = live.filter((i) => (filter === "all" ? true : filter === "picked" ? picked.has(i.id) : i.lane === filter));
  const rep = reps.find((r) => r.owner === to);

  const choose = (owner: string) => {
    setTo(owner);
    if (!touched) setPicked(draftOf(queue, owner));
  };
  const toggle = (id: string, on: boolean) => {
    setTouched(true);
    setPicked((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  };
  const recommend = () => {
    setPicked(draftOf(queue, to));
    setTouched(false);
  };
  const clear = () => {
    setPicked(new Set());
    setTouched(true);
  };
  const pushed = () => {
    setPicked(new Set());
    setTouched(false);
  };
  const skip = (id: string) =>
    startSkip(async () => {
      setHidden((h) => new Set(h).add(id));
      const r = await skipCompany(id);
      if (r.ok) return setSkipError(null);
      setHidden((h) => {
        const n = new Set(h);
        n.delete(id);
        return n;
      });
      setSkipError(r.error);
    });

  return (
    <div className="grid gap-5">
      <div className={cn("grid items-start gap-5", reps.length > 1 && "lg:grid-cols-2")}>
        {reps.map((r) => (
          <RepCard key={r.owner} rep={r} incoming={r.owner === to ? selected.length : 0} />
        ))}
      </div>

      <section className="card grid min-w-0 gap-3 p-4 sm:p-5" aria-labelledby="queue-title">
        <header className="min-w-0">
          <h2 id="queue-title" className="font-display text-[18px] font-semibold tracking-[-0.01em]">
            Next to push
          </h2>
          <p className="mt-1 max-w-[70ch] text-[13px] leading-relaxed text-ink-3">
            Radar signals first, best score on top, then the best-fitting backlog. Pick a rep and their recommended companies are ticked. Change the ticks, then push.
          </p>
        </header>

        {rep ? (
          <PushBar rep={rep} reps={reps} selected={selected} perCompany={perCompany} onRep={choose} onRecommend={recommend} onClear={clear} onPushed={pushed} />
        ) : (
          <p className="text-[12.5px] text-ink-3">No active reps. Add one under Reps and weekly targets.</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", "All", live.length],
                ["picked", "Selected", selected.length],
                ["signal", "Radar signal", live.filter((i) => i.lane === "signal").length],
                ["backfill", "Backfill", live.filter((i) => i.lane === "backfill").length],
              ] as const
            ).map(([f, label, n]) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={cn("press inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium", filter === f ? "bg-strong text-white" : "bg-row text-ink-2 hover:text-ink")}
              >
                {f === "signal" || f === "backfill" ? <span aria-hidden className={cn("size-1.5 rounded-full", filter === f ? "bg-white" : DOT[f])} /> : null}
                {label}
                <span className={cn("tabular", filter === f ? "text-white/70" : "text-ink-4")}>{num(n)}</span>
              </button>
            ))}
          </div>
          {skipError ? (
            <p role="alert" className="text-[12.5px] text-red">
              {skipError}
            </p>
          ) : null}
        </div>

        <div className="-mx-1 max-h-[70vh] overflow-y-auto border-t border-row">
          <table className="w-full border-separate border-spacing-0 text-left">
            <thead className="sticky top-0 z-10 bg-white text-[11.5px] text-ink-3">
              <tr>
                <th className="w-9 border-b border-row px-1 py-2 font-medium">
                  <span className="sr-only">Select</span>
                </th>
                <th className="w-8 border-b border-row py-2 font-medium">#</th>
                <th className="border-b border-row py-2 font-medium">Company</th>
                <th className="hidden border-b border-row px-2 py-2 text-right font-medium sm:table-cell">Score</th>
                <th className="w-9 border-b border-row py-2">
                  <span className="sr-only">Skip</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((i) => {
                const on = picked.has(i.id);
                const theirs = i.account && i.account !== to;
                return (
                  <tr key={i.id} className={cn("group align-top transition-colors duration-150", on ? "bg-forest-soft/60" : "hover:bg-row/60")}>
                    <td className="border-b border-row px-1 py-2">
                      <input type="checkbox" checked={on} onChange={(e) => toggle(i.id, e.target.checked)} aria-label={`Select ${i.name}`} className="mt-0.5 size-4 cursor-pointer accent-[var(--forest)]" />
                    </td>
                    <td className="border-b border-row py-2 pt-2.5 font-mono text-[11px] text-ink-4 tabular">{live.indexOf(i) + 1}</td>
                    <td className="min-w-0 max-w-0 border-b border-row py-2 pr-2">
                      <span className="flex items-center gap-1.5">
                        <Link href={`/companies/${encodeURIComponent(i.id)}`} className="flex min-w-0 items-center gap-1.5 hover:text-forest">
                          <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", DOT[i.lane])} />
                          <span className="truncate font-display text-[13.5px] font-semibold">{i.name}</span>
                          {i.domain ? <span className="hidden truncate font-mono text-[11px] text-ink-4 md:inline">{i.domain}</span> : null}
                        </Link>
                        {i.account ? (
                          <span
                            title={`Owned by ${i.account} in HubSpot`}
                            className={cn("shrink-0 rounded-[5px] px-1.5 py-px text-[10.5px] font-semibold", theirs ? "bg-amber-soft text-amber" : "bg-row text-ink-3")}
                          >
                            {i.account}&apos;s account
                          </span>
                        ) : null}
                      </span>
                      <span className="block truncate text-[12px] text-ink-3" title={i.capped ? `Held back: this signal type hit its weekly cap (Signal setup). ${i.why}` : i.why}>
                        {i.capped ? <span className="mr-1.5 rounded-[5px] bg-amber-soft px-1.5 py-px text-[10.5px] font-semibold text-amber">Weekly cap</span> : null}
                        {i.why}
                      </span>
                    </td>
                    <td className="hidden border-b border-row px-2 py-2 pt-2.5 text-right font-mono text-[11.5px] text-ink-3 tabular sm:table-cell">
                      {i.lane === "signal" ? i.score.toFixed(2) : i.fit != null ? `fit ${i.fit}` : ""}
                    </td>
                    <td className="border-b border-row py-1.5 pr-1">
                      <button
                        type="button"
                        onClick={() => skip(i.id)}
                        title="Skip for 30 days"
                        aria-label={`Skip ${i.name} for 30 days`}
                        className="press grid size-7 place-items-center rounded-md text-ink-4 opacity-60 hover:bg-white hover:text-ink-2 hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100"
                      >
                        <EyeOff aria-hidden className="size-3.5" strokeWidth={1.8} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {!shown.length ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[13px] text-ink-3">
                    {filter === "picked" ? "Nothing selected." : "No eligible companies left. Run Radar or widen the base to refill the queue."}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function PushBar({
  rep,
  reps,
  selected,
  perCompany,
  onRep,
  onRecommend,
  onClear,
  onPushed,
}: {
  rep: RepPlan;
  reps: RepPlan[];
  selected: QueueItem[];
  perCompany: number;
  onRep: (owner: string) => void;
  onRecommend: () => void;
  onClear: () => void;
  onPushed: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState<PushResult | null>(null);
  const [pending, start] = useTransition();
  const n = selected.length;
  const over = n > rep.room;
  const colleagues = selected.filter((i) => i.account && i.account !== rep.owner).length;

  const note = over
    ? `${rep.owner} has room for ${num(rep.room)} more this week.`
    : rep.room === 0
      ? `${rep.owner} is full for this week.`
      : `Room for ${num(rep.room)} · recommended ${num(rep.recommended)}${n > rep.recommended ? ` · ${num(n - rep.recommended)} into the room kept for Duo` : ""}${reps.length > 1 ? ". The recommendation alternates between reps, so each gets an even share of the best companies" : ""}`;

  return (
    <div className="grid gap-2 rounded-[12px] border border-line bg-shell px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <label className="flex items-center gap-2 text-[13px] text-ink-2">
          <span className="font-mono tabular font-medium text-ink">{num(n)}</span> selected, push to
          <select
            value={rep.owner}
            disabled={pending}
            onChange={(e) => {
              setConfirm(false);
              setResult(null);
              onRep(e.target.value);
            }}
            className="h-8 rounded-[8px] border border-line bg-white px-2 font-display text-[13px] font-medium text-ink outline-none focus:border-forest"
          >
            {reps.map((r) => (
              <option key={r.owner} value={r.owner}>
                {r.owner}
              </option>
            ))}
          </select>
        </label>
        <span className="flex items-center gap-1 text-[12.5px]">
          <button type="button" onClick={onRecommend} disabled={pending} className="press rounded-md px-2 py-1 text-ink-2 hover:bg-white hover:text-ink">
            Select recommended ({num(rep.recommended)})
          </button>
          <button type="button" onClick={onClear} disabled={!n || pending} className="press rounded-md px-2 py-1 text-ink-2 hover:bg-white hover:text-ink disabled:opacity-40">
            Clear
          </button>
        </span>
        <span className="ml-auto">
          {confirm ? null : (
            <button
              type="button"
              disabled={!n || over || pending}
              className={btn.primary}
              onClick={() => {
                setResult(null);
                setConfirm(true);
              }}
            >
              <Send aria-hidden className="size-4" />
              {n ? `Push ${num(n)} to ${rep.owner}` : "Select companies"}
            </button>
          )}
        </span>
      </div>

      <p className={cn("text-[12px]", over ? "text-amber" : "text-ink-3")}>
        {note}
        {colleagues ? <span className="text-amber"> · {num(colleagues)} selected are a colleague&apos;s HubSpot account</span> : null}
      </p>

      {confirm ? (
        <div role="group" aria-label="Confirm push" className="reveal flex flex-wrap items-center gap-2 rounded-[10px] bg-white px-3 py-2 text-[12.5px] text-ink-2">
          <span className="min-w-0 flex-1">
            New Amplemarket lead list for {rep.owner}: {num(n)} companies, up to {perCompany} HR contacts each.
          </span>
          <button
            type="button"
            disabled={pending}
            className={btn.primary}
            onClick={() =>
              start(async () => {
                const r = await pushCompanies(rep.owner, selected.map((i) => i.id));
                setResult(r);
                setConfirm(false);
                if (r.ok) onPushed();
              })
            }
          >
            {pending ? "Finding HR contacts…" : "Create lead list"}
          </button>
          {!pending ? (
            <button type="button" aria-label="Cancel" className="press rounded-md p-1 text-ink-3 hover:bg-row" onClick={() => setConfirm(false)}>
              <X className="size-4" />
            </button>
          ) : null}
        </div>
      ) : null}

      {result ? (
        <p role="status" className={cn("text-[12.5px]", result.ok ? "text-forest-mid" : "text-red")}>
          {result.ok
            ? `Sent ${result.sent} companies (${result.leads} HR contacts) to “${result.listName}”.${result.noPeople ? ` ${result.noPeople} had no HR contact in Amplemarket and stay in the queue.` : ""}`
            : result.error}
        </p>
      ) : null}
    </div>
  );
}

function RepCard({ rep, incoming }: { rep: RepPlan; incoming: number }) {
  const inPipe = rep.pipeline.length;
  const max = Math.max(rep.target, inPipe + incoming + rep.duoReserve, 1);
  const pct = (v: number) => `${(v / max) * 100}%`;
  const over = incoming > rep.room;

  return (
    <section className="card grid min-w-0 content-start gap-4 p-4 sm:p-5" aria-label={`${rep.owner} this week`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Owner name={rep.owner} />
          <p className="mt-2 font-display text-[28px] font-medium leading-none tracking-[-0.02em] tabular">
            {num(inPipe)}
            <span className="text-[16px] text-ink-4"> / {num(rep.target)}</span>
          </p>
          <p className="mt-1 text-[12.5px] text-ink-3">in the pipeline this week</p>
        </div>
        <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-right text-[12.5px]">
          <dt className="text-ink-3">Pushed by Radar</dt>
          <dd className="font-mono tabular text-ink">{num(rep.counts.pushed)}</dd>
          <dt className="text-ink-3">Duo started</dt>
          <dd className="font-mono tabular text-ink">{num(rep.counts.duo)}</dd>
          <dt className="text-ink-3" title={`Amplemarket Duo started ${rep.duoAvg} a week for ${rep.owner} over the last 4 weeks, spread over the workdays left`}>
            Duo still expected
          </dt>
          <dd className="font-mono tabular text-ink">{rep.duoReserve ? `~${num(rep.duoReserve)}` : "none"}</dd>
          <dt className="font-medium text-ink-2">Room left</dt>
          <dd className="font-mono font-medium tabular text-forest-deep">{num(rep.room)}</dd>
        </dl>
      </header>

      <div className="grid gap-1.5">
        <div className="relative flex h-2.5 overflow-hidden rounded-full bg-row" aria-hidden>
          <span className="h-full bg-forest-deep" style={{ width: pct(rep.counts.pushed) }} />
          <span className="h-full bg-duo" style={{ width: pct(rep.counts.duo) }} />
          <span className={cn("h-full transition-[width] duration-200 ease-out", over ? "bg-amber" : "bg-forest/45")} style={{ width: pct(incoming) }} />
          <span className={cn("h-full opacity-50", HATCH)} style={{ width: pct(rep.duoReserve) }} />
          <span className="absolute inset-y-0 w-px bg-ink" style={{ left: `calc(${pct(rep.target)} - 1px)` }} />
        </div>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-ink-3">
          <Legend tone="bg-forest-deep" label="Pushed" />
          <Legend tone="bg-duo" label="Duo" />
          {incoming ? <Legend tone={over ? "bg-amber" : "bg-forest/45"} label={`Selected ${num(incoming)}`} /> : null}
          {rep.duoReserve ? <Legend tone={HATCH} label="Duo expected" /> : null}
        </ul>
      </div>

      {inPipe ? (
        <details className="group/d -mt-1">
          <summary className="press inline-flex cursor-pointer list-none items-center gap-1 rounded-md text-[12.5px] font-medium text-ink-2 hover:text-ink [&::-webkit-details-marker]:hidden">
            <ChevronDown aria-hidden className="size-3.5 transition-transform duration-200 ease-out group-open/d:rotate-180" />
            What&apos;s already in ({num(inPipe)})
          </summary>
          <ol className="mt-2 max-h-[240px] overflow-y-auto border-t border-row">
            {rep.pipeline.map((i) => (
              <PipelineRow key={i.id} item={i} />
            ))}
          </ol>
        </details>
      ) : (
        <p className="-mt-1 text-[12.5px] text-ink-3">Nothing in the pipeline yet this week. Sync Amplemarket first if Duo has been running.</p>
      )}
    </section>
  );
}

function Legend({ tone, label }: { tone: string; label: string }) {
  return (
    <li className="inline-flex items-center gap-1.5 tabular">
      <span aria-hidden className={cn("size-2 rounded-[3px]", tone)} />
      {label}
    </li>
  );
}

function PipelineRow({ item }: { item: PlanItem }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2 border-b border-row py-1.5 last:border-0">
      <Link href={`/companies/${encodeURIComponent(item.id)}`} className="flex min-w-0 items-center gap-1.5 hover:text-forest">
        <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", item.pushed ? "bg-forest-deep" : DOT[item.lane])} />
        <span className="truncate font-display text-[13px] font-semibold">{item.name}</span>
      </Link>
      <span className="truncate text-right text-[11.5px] text-ink-4" title={item.why}>
        {item.pushed ? "Pushed" : "Duo"}
      </span>
    </li>
  );
}
