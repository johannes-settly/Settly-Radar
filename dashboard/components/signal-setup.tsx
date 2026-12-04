"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { ArrowUpRight, ChevronDown, ExternalLink } from "lucide-react";
import { saveSignal, type SignalPatch } from "@/app/(app)/signal-types/actions";
import { SignalChip, btn } from "@/components/ledger";
import { date, num } from "@/lib/format";
import type { SignalConfig } from "@/lib/signal-config";
import { SETTING_FIELDS, type SettingField } from "@/lib/signal-types";
import { cn } from "@/lib/utils";

const COLS = "xl:grid-cols-[52px_minmax(0,1fr)_172px_108px_64px_64px_64px_32px]";

export function SignalSetup({ configs, canSave }: { configs: SignalConfig[]; canSave: boolean }) {
  const custom = configs.filter((c) => c.lane === "custom").sort((a, b) => Number(b.live) - Number(a.live) || b.hitsTotal - a.hitsTotal);
  const duo = configs.filter((c) => c.lane === "duo");
  const planned = configs.filter((c) => c.lane === "planned");
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="grid gap-5">
      {!canSave ? (
        <p role="status" className="rounded-[12px] bg-amber-soft px-4 py-3 text-[13px] text-amber">
          Read-only for now: the database does not have the signal config columns yet. Run <code className="font-mono text-[12px]">supabase/migrations/20261204100000_signal_config.sql</code> to edit settings here.
        </p>
      ) : null}

      <section className="card min-w-0 overflow-hidden" aria-labelledby="custom-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-5 pb-3">
          <h2 id="custom-h" className="text-[17px] font-semibold tracking-[-0.01em]">
            Radar detects
          </h2>
          <p className="text-[13px] text-ink-3">Settly&apos;s own signals. Open a row to see how it works and tune it.</p>
        </div>
        <div role="row" className={cn("hidden border-y border-line bg-shell/60 px-3 py-2 font-display text-[11.5px] font-medium text-ink-3 xl:grid", COLS)}>
          <span className="pl-1">Live</span>
          <span>Signal</span>
          <span>Duo agent</span>
          <span>Last run</span>
          <span className="text-right">Found</span>
          <span className="text-right">Strength</span>
          <span className="text-right">Half-life</span>
          <span />
        </div>
        <ul>
          {custom.map((c) => (
            <SignalRow key={c.code} c={c} canSave={canSave} open={open === c.code} onToggle={() => setOpen(open === c.code ? null : c.code)} />
          ))}
        </ul>
      </section>

      <section className="card min-w-0 p-5" aria-labelledby="duo-h">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="duo-h" className="text-[17px] font-semibold tracking-[-0.01em]">
            Amplemarket Duo watches
          </h2>
          <p className="text-[13px] text-ink-3">Set up in Amplemarket, not here. Duo has no read API: picks show up after a rep starts a sequence and the sync runs.</p>
        </div>
        <ul className="grid gap-x-6 sm:grid-cols-2">
          {duo.map((c) => (
            <li key={c.code} className="flex items-center gap-3 border-b border-row py-2 text-[13px] last:border-0 sm:[&:nth-last-child(2)]:border-0">
              <span className="w-9 shrink-0 font-mono text-[11px] text-ink-4">{c.code}</span>
              <span className="min-w-0 flex-1 truncate text-ink-2">{c.name}</span>
              <span className="shrink-0 text-[12px] text-ink-3">{c.kind ? (c.hitsTotal ? <Link href={`/signals?type=${encodeURIComponent(c.code)}`} className="font-medium text-forest hover:text-forest-deep">{num(c.hitsTotal)} picks</Link> : "no picks yet") : c.duo_agent}</span>
            </li>
          ))}
        </ul>
      </section>

      <details className="card group min-w-0 p-5">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <span>
            <span className="text-[15px] font-semibold text-ink">Not built yet</span>
            <span className="ml-2 text-[13px] text-ink-3">{planned.length} ideas from the signal list, no detector</span>
          </span>
          <ChevronDown aria-hidden className="size-4 text-ink-3 transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <ul className="mt-3 grid gap-x-6 sm:grid-cols-2">
          {planned.map((c) => (
            <li key={c.code} className="grid grid-cols-[36px_minmax(0,1fr)] gap-x-3 border-b border-row py-2 text-[13px] last:border-0">
              <span className="font-mono text-[11px] leading-5 text-ink-4">{c.code}</span>
              <span className="min-w-0">
                <span className="text-ink-2">{c.name}</span>
                <span className="block text-[12px] text-ink-4">{c.method}</span>
              </span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function SignalRow({ c, canSave, open, onToggle }: { c: SignalConfig; canSave: boolean; open: boolean; onToggle: () => void }) {
  const [live, setLive] = useState(c.live);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const panelId = useId();

  const flip = () => {
    const next = !live;
    setLive(next);
    setError(null);
    start(async () => {
      const r = await saveSignal(c.code, { live: next });
      if (!r.ok) {
        setLive(!next);
        setError(r.error);
      }
    });
  };

  return (
    <li className={cn("border-b border-row last:border-0", open && "bg-shell/40")}>
      <div className={cn("grid grid-cols-[52px_minmax(0,1fr)_32px] items-center px-3", COLS)}>
        <div className="pl-1">
          <Switch checked={live} disabled={!canSave || pending} onChange={flip} label={`${c.name} live`} />
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          className="col-span-2 grid min-w-0 cursor-pointer grid-cols-[minmax(0,1fr)_32px] items-center gap-x-3 py-3 text-left xl:col-span-7 xl:grid-cols-subgrid"
        >
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              <SignalChip grp={c.grp}>{c.code}</SignalChip>
              <span className={cn("min-w-0 font-display text-[14px] font-semibold leading-snug xl:truncate", live ? "text-ink" : "text-ink-3")}>{c.name}</span>
            </span>
            <span className="mt-0.5 block text-[12px] text-ink-3 xl:truncate">{c.source}</span>
            <span className="mt-1 flex flex-wrap gap-x-3 font-mono text-[11.5px] text-ink-3 tabular xl:hidden">
              <span>{c.lastRun ? date(c.lastRun.at, false) : "never run"}</span>
              <span>{num(c.hitsLastRun)} found</span>
              <span>
                {c.strength.toFixed(2)} · {c.half_life_days} d
              </span>
              <span>{c.duo ? c.duo.name.replace("Settly · ", "") : "no Duo agent"}</span>
            </span>
          </span>
          <span className="hidden min-w-0 xl:block">
            <DuoCell duo={c.duo} cap={c.weekly_cap ?? null} />
          </span>
          <span className="hidden xl:block">
            <LastRun c={c} />
          </span>
          <span className="hidden text-right font-mono text-[13px] tabular text-ink xl:block">{num(c.hitsLastRun)}</span>
          <span className="hidden text-right font-mono text-[13px] tabular text-ink-2 xl:block">{c.strength.toFixed(2)}</span>
          <span className="hidden text-right font-mono text-[13px] tabular text-ink-2 xl:block">{c.half_life_days} d</span>
          <span className="grid place-items-center">
            <ChevronDown aria-hidden className={cn("size-4 text-ink-3 transition-transform duration-200 ease-out", open && "rotate-180")} />
          </span>
        </button>
      </div>
      {error ? (
        <p role="alert" className="px-5 pb-3 text-[12.5px] text-red">
          {error}
        </p>
      ) : null}
      {open ? <Panel id={panelId} c={c} canSave={canSave} /> : null}
    </li>
  );
}

function DuoCell({ duo, cap }: { duo: SignalConfig["duo"]; cap: number | null }) {
  if (!duo) return <span className="text-[12.5px] text-ink-4">Not sent to Duo</span>;
  return (
    <span className="block min-w-0">
      <span className="block truncate text-[12.5px] text-ink-2">{duo.name.replace("Settly · ", "")}</span>
      <span className={cn("mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-[11.5px]", duo.connected ? "text-forest-mid" : "text-amber")}>
        <span aria-hidden className="size-1.5 rounded-full bg-current" />
        {duo.connected ? "Connected" : "No webhook"}
        {cap != null ? <span className="text-ink-4">· {cap}/wk</span> : null}
      </span>
    </span>
  );
}

const RUN_TONE = { ok: "bg-forest", empty: "bg-amber", error: "bg-red", skipped: "bg-ink-4" } as const;
const RUN_LABEL = { ok: "found signals", empty: "nothing found", error: "failed", skipped: "switched off" } as const;

function LastRun({ c }: { c: SignalConfig }) {
  if (!c.lastRun) return <span className="text-[12.5px] text-ink-4">Never run</span>;
  return (
    <span className="block">
      <span className="flex items-center gap-1.5 text-[12.5px] text-ink-2">
        <span aria-hidden className={cn("size-1.5 rounded-full", RUN_TONE[c.lastRun.status])} />
        {date(c.lastRun.at, false)}
      </span>
      <span className="block text-[11.5px] text-ink-4">{RUN_LABEL[c.lastRun.status]}</span>
    </span>
  );
}

type Form = { strength: string; half_life_days: string; weekly_cap: string; settings: Record<string, string> };

function toForm(c: SignalConfig): Form {
  const fields = c.kind ? SETTING_FIELDS[c.kind] ?? [] : [];
  return {
    strength: String(c.strength),
    half_life_days: String(c.half_life_days),
    weekly_cap: c.weekly_cap == null ? "" : String(c.weekly_cap),
    settings: Object.fromEntries(fields.map((f) => [f.key, f.type === "list" ? ((c.settings[f.key] as string[] | undefined) ?? []).join("\n") : String(c.settings[f.key] ?? "")])),
  };
}

function Panel({ id, c, canSave }: { id: string; c: SignalConfig; canSave: boolean }) {
  const initial = toForm(c);
  const [form, setForm] = useState(initial);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const fields = c.kind ? SETTING_FIELDS[c.kind] ?? [] : [];
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const strength = Number(form.strength);
  const half = Number(form.half_life_days);
  const after30 = Number.isFinite(strength) && half > 0 ? strength * 0.5 ** (30 / half) : null;
  const isCap = c.kind === "hiring";

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const patch: SignalPatch = {
      strength: Number(form.strength),
      half_life_days: Number(form.half_life_days),
      ...(c.duo ? { weekly_cap: form.weekly_cap.trim() === "" ? null : Number(form.weekly_cap) } : {}),
      ...(fields.length ? { settings: Object.fromEntries(fields.map((f) => [f.key, f.type === "list" ? form.settings[f.key].split("\n") : Number(form.settings[f.key])])) } : {}),
    };
    setMsg(null);
    start(async () => {
      const r = await saveSignal(c.code, patch);
      setMsg(r.ok ? { tone: "ok", text: "Saved. The next weekly run uses these settings." } : { tone: "error", text: r.error });
    });
  };

  return (
    <div id={id} className="reveal grid gap-6 border-t border-row px-5 py-5 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px] xl:pl-[68px]">
      <div className="grid min-w-0 content-start gap-5">
        <div>
          <h3 className="text-[13px] font-semibold text-ink">How it works</h3>
          <p className="mt-1 max-w-[68ch] text-[13.5px] leading-relaxed text-ink-2">{c.method}</p>
        </div>
        <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[13px]">
          <dt className="text-ink-3">Source</dt>
          <dd className="min-w-0 text-ink-2">
            {c.source_url ? (
              <a href={c.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline decoration-line hover:text-forest hover:decoration-forest">
                {c.source}
                <ExternalLink aria-hidden className="size-3" />
              </a>
            ) : (
              c.source
            )}
          </dd>
          <dt className="text-ink-3">Last input</dt>
          <dd className="min-w-0 truncate font-mono text-[12px] text-ink-2">{c.lastRun?.input ?? "n/a"}</dd>
          <dt className="text-ink-3">Checked</dt>
          <dd className="text-ink-2">{c.frequency ?? "n/a"}</dd>
          <dt className="text-ink-3">Reach</dt>
          <dd className="text-ink-2">{c.persona ?? "n/a"}</dd>
        </dl>
        <div className="min-w-0">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-[13px] font-semibold text-ink">Latest detections</h3>
            {c.hitsTotal ? (
              <Link href={`/signals?type=${encodeURIComponent(c.code)}`} className="inline-flex items-center gap-1 text-[12.5px] font-medium text-forest hover:text-forest-deep">
                All {num(c.hitsTotal)}
                <ArrowUpRight aria-hidden className="size-3.5" />
              </Link>
            ) : null}
          </div>
          {c.recent.length ? (
            <ul className="mt-1.5">
              {c.recent.map((s) => (
                <li key={s.id} className="grid grid-cols-[52px_minmax(0,1fr)_16px] items-baseline gap-x-3 border-b border-row py-1.5 text-[12.5px] last:border-0 2xl:grid-cols-[52px_minmax(0,180px)_minmax(0,1fr)_16px]">
                  <span className="font-mono text-[11.5px] text-ink-4 tabular">{date(s.date, false)}</span>
                  <span className="min-w-0 2xl:contents">
                    <Link href={`/companies/${encodeURIComponent(s.companyId)}`} className="block truncate font-medium text-ink hover:text-forest">
                      {s.company}
                    </Link>
                    <span className="block truncate text-ink-3" title={s.label}>
                      {s.label}
                    </span>
                  </span>
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noreferrer" aria-label={`Source for ${s.company}`} className="text-ink-4 hover:text-forest">
                      <ExternalLink aria-hidden className="size-3" />
                    </a>
                  ) : (
                    <span />
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-[13px] text-ink-3">Nothing detected yet. Check the keywords or the input file.</p>
          )}
        </div>
      </div>

      <form onSubmit={save} className="grid content-start gap-3 rounded-[12px] border border-line bg-white p-4">
        <h3 className="text-[13px] font-semibold text-ink">Tune</h3>
        <Field label={isCap ? "Max weight" : "Strength"} hint={isCap ? "Hiring adds weight per role up to this cap." : "Weight on the day it fires, 0 to 1."}>
          {(id) => <NumberInput id={id} value={form.strength} step={0.01} min={0} max={1} disabled={!canSave} onChange={(v) => setForm({ ...form, strength: v })} />}
        </Field>
        <Field label="Half-life" hint={after30 != null ? `Weight halves every half-life. After 30 days: ${after30.toFixed(2)}.` : "Weight halves every half-life."}>
          {(id) => <NumberInput id={id} value={form.half_life_days} step={1} min={1} max={730} unit="days" disabled={!canSave} onChange={(v) => setForm({ ...form, half_life_days: v })} />}
        </Field>
        {c.duo ? (
          <Field label="Weekly cap to Duo" hint="Max companies sent to the agent per week. Empty means no cap.">
            {(id) => <NumberInput id={id} value={form.weekly_cap} step={1} min={0} max={200} unit="per week" placeholder="No cap" disabled={!canSave} onChange={(v) => setForm({ ...form, weekly_cap: v })} />}
          </Field>
        ) : null}
        {fields.map((f) => (
          <SettingInput key={f.key} f={f} value={form.settings[f.key] ?? ""} disabled={!canSave} onChange={(v) => setForm({ ...form, settings: { ...form.settings, [f.key]: v } })} />
        ))}
        <div className="mt-1 flex items-center gap-2">
          <button type="submit" disabled={!canSave || !dirty || pending} className={cn(btn.primary, "h-8 px-3 text-[13px]")}>
            {pending ? "Saving…" : "Save"}
          </button>
          <button type="button" disabled={!dirty || pending} onClick={() => (setForm(initial), setMsg(null))} className={cn(btn.secondary, "h-8 px-3 text-[13px]")}>
            Reset
          </button>
        </div>
        <p aria-live="polite" className={cn("min-h-[18px] text-[12px]", msg?.tone === "error" ? "text-red" : "text-ink-3")}>
          {msg?.text ?? (c.updated_at ? `Last changed ${date(c.updated_at)}${c.updated_by ? ` by ${c.updated_by}` : ""}.` : "")}
        </p>
      </form>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-[12.5px] font-medium text-ink-2">
        {label}
      </label>
      {children(id)}
      {hint ? <p className="text-[11.5px] leading-snug text-ink-4">{hint}</p> : null}
    </div>
  );
}

const INPUT = "h-8 min-w-0 rounded-[8px] border border-line bg-white px-2.5 font-mono text-[13px] tabular text-ink outline-none transition-colors duration-150 placeholder:text-ink-4 focus:border-forest disabled:bg-shell disabled:text-ink-3";

function NumberInput({ id, value, onChange, step, min, max, unit, placeholder, disabled }: { id?: string; value: string; onChange: (v: string) => void; step: number; min: number; max: number; unit?: string; placeholder?: string; disabled?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <input id={id} type="number" inputMode="decimal" value={value} step={step} min={min} max={max} placeholder={placeholder} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={cn(INPUT, "w-24")} />
      {unit ? <span className="text-[12px] text-ink-3">{unit}</span> : null}
    </span>
  );
}

function SettingInput({ f, value, onChange, disabled }: { f: SettingField; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <Field label={f.label} hint={f.help}>
      {(id) => f.type === "list" ? (
        <textarea id={id} value={value} rows={6} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={cn(INPUT, "h-auto py-2 text-[12.5px] leading-relaxed")} />
      ) : (
        <NumberInput id={id} value={value} step={f.step ?? 1} min={f.min ?? 0} max={f.max ?? 1000} unit={f.unit} disabled={disabled} onChange={onChange} />
      )}
    </Field>
  );
}

function Switch({ checked, onChange, disabled, label }: { checked: boolean; onChange: () => void; disabled?: boolean; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onChange}
      className={cn(
        "press relative inline-flex h-[18px] w-8 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60",
        checked ? "bg-forest" : "bg-shell-deep ring-1 ring-inset ring-line",
      )}
    >
      <span aria-hidden className={cn("size-3.5 rounded-full bg-white shadow-[0_1px_2px_rgb(38_45_64/.25)] transition-transform duration-200 ease-out", checked ? "translate-x-[16px]" : "translate-x-[2px]")} />
    </button>
  );
}
