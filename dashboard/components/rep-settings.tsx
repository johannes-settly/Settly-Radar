"use client";

import { useState, useTransition } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { saveRep, type Done } from "@/app/(app)/list/actions";
import type { RepRow } from "@/app/(app)/list/plan";
import { btn } from "@/components/ledger";
import { cn } from "@/lib/utils";

const INPUT = "h-8 min-w-0 rounded-[8px] border border-line bg-white px-2.5 text-[13px] text-ink outline-none transition-colors duration-150 placeholder:text-ink-4 focus:border-forest disabled:bg-shell disabled:text-ink-3";

export function RepSettings({ rows, editable }: { rows: RepRow[]; editable: boolean }) {
  return (
    <details className="card group/r p-4 sm:p-5">
      <summary className="press flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-display text-[16px] font-semibold">Reps and weekly targets</span>
          <span className="block text-[12.5px] text-ink-3">
            {rows.filter((r) => r.active).map((r) => `${r.name} ${r.weekly_target}`).join(" · ")}
          </span>
        </span>
        <ChevronDown aria-hidden className="size-4 text-ink-3 transition-transform duration-200 ease-out group-open/r:rotate-180" />
      </summary>
      <div className="mt-4 grid gap-3 border-t border-row pt-4">
        {!editable ? (
          <p className="max-w-[70ch] rounded-[10px] bg-amber-soft px-3 py-2 text-[12.5px] text-ink-2">
            Using the built-in defaults. Run <code className="font-mono text-[12px]">supabase/migrations/20261209140000_reps.sql</code> in the Supabase SQL editor to edit targets and add reps here.
          </p>
        ) : null}
        <p className="max-w-[70ch] text-[12.5px] leading-relaxed text-ink-3">
          Weekly target is how many companies should enter a rep&apos;s pipeline each week, Duo and Radar together. The recommended push is the target minus what is already in, minus the Duo picks still expected this week (their 4-week average, spread over the workdays left).
        </p>
        <div className="grid gap-2">
          {rows.map((r) => (
            <RepRowForm key={r.name} row={r} disabled={!editable} />
          ))}
          {editable ? <RepRowForm row={null} disabled={false} /> : null}
        </div>
      </div>
    </details>
  );
}

function RepRowForm({ row, disabled }: { row: RepRow | null; disabled: boolean }) {
  const [name, setName] = useState(row?.name ?? "");
  const [target, setTarget] = useState(String(row?.weekly_target ?? 100));
  const [email, setEmail] = useState(row?.amplemarket_email ?? "");
  const [active, setActive] = useState(row?.active ?? true);
  const [result, setResult] = useState<Done | null>(null);
  const [pending, start] = useTransition();
  const dirty = !row || name !== row.name || target !== String(row.weekly_target) || email !== (row.amplemarket_email ?? "") || active !== row.active;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await saveRep({ name, weekly_target: Number(target), active, amplemarket_email: email });
      setResult(r);
      if (r.ok && !row) {
        setName("");
        setEmail("");
        setTarget("100");
      }
    });
  };

  return (
    <form onSubmit={submit} className={cn("grid items-center gap-2 sm:grid-cols-[140px_110px_minmax(0,1fr)_auto_auto]", !row && "border-t border-dashed border-line pt-3")}>
      <input aria-label="First name" placeholder="First name" value={name} onChange={(e) => setName(e.target.value)} disabled={disabled || Boolean(row)} required className={INPUT} />
      <label className="flex items-center gap-1.5 text-[12px] text-ink-3">
        <input aria-label={`Weekly target${row ? ` for ${row.name}` : ""}`} type="number" inputMode="numeric" min={0} max={500} value={target} onChange={(e) => setTarget(e.target.value)} disabled={disabled} className={cn(INPUT, "w-[64px] font-mono tabular")} />
        / week
      </label>
      <input aria-label={`Amplemarket email${row ? ` for ${row.name}` : ""}`} type="email" placeholder="Amplemarket email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} disabled={disabled} className={INPUT} />
      <label className="flex items-center gap-2 text-[12.5px] text-ink-2">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} disabled={disabled} className="size-4 accent-[var(--forest)]" />
        Active
      </label>
      <span className="flex items-center gap-2">
        <button type="submit" disabled={disabled || pending || !dirty || !name.trim()} className={cn(btn.secondary, "h-8")}>
          {row ? null : <Plus aria-hidden className="size-3.5" />}
          {pending ? "Saving…" : row ? "Save" : "Add rep"}
        </button>
        {result ? (
          <span role="status" className={cn("text-[12px]", result.ok ? "text-forest-mid" : "text-red")}>
            {result.ok ? "Saved" : result.error}
          </span>
        ) : null}
      </span>
    </form>
  );
}
