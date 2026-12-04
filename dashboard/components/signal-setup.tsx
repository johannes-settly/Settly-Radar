"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { ArrowUpRight, ChevronDown, ExternalLink } from "lucide-react";
import { saveSignal, testDuo, type SignalPatch } from "@/app/(app)/signal-types/actions";
import { AGENT_PROMPT, SHARED_PROMPT, setupSteps } from "@/lib/duo-setup";
import { SignalChip, btn } from "@/components/ledger";
import { date, num } from "@/lib/format";
import type { SignalConfig } from "@/lib/signal-config";
import { DUO_WEBHOOK_ENV, SETTING_FIELDS, type SettingField } from "@/lib/signal-types";
import { cn } from "@/lib/utils";
import { stageOf, type Stage } from "@/lib/signal-stage";

const COLS = "xl:grid-cols-[52px_minmax(0,1fr)_172px_108px_64px_64px_64px_32px]";

export function SignalSetup({ configs, canSave }: { configs: SignalConfig[]; canSave: boolean }) {
  const custom = configs.filter((c) => c.lane === "custom").sort((a, b) => Number(b.live) - Number(a.live) || b.hitsTotal - a.hitsTotal);
  const byStage = (st: Stage) => custom.filter((c) => stageOf(c) === st);
  const duo = configs.filter((c) => c.lane === "duo").sort((a, b) => Number(duoActive(b)) - Number(duoActive(a)));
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
          <p className="text-[13px] text-ink-3">Open a row to see how it works, tune it or set it up.</p>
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
        {STAGES.map(({ stage, title, note }) => {
          const rows = byStage(stage);
          if (!rows.length) return null;
          return (
            <div key={stage}>
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line bg-shell/60 px-5 py-2.5">
                <h3 className={cn("flex items-center gap-2 font-display text-[13px] font-semibold", stage === "waiting" ? "text-ink-3" : "text-ink")}>
                  <span aria-hidden className={cn("size-2 rounded-full", { live: "bg-forest", configured: "border-[1.5px] border-forest-mid", waiting: "border-[1.5px] border-ink-4" }[stage])} />
                  {title} · {rows.length}
                </h3>
                <p className="text-[12px] text-ink-3">{note}</p>
              </div>
              <ul>
                {rows.map((c) => (
                  <SignalRow key={c.code} c={c} canSave={canSave} open={open === c.code} onToggle={() => setOpen(open === c.code ? null : c.code)} />
                ))}
              </ul>
            </div>
          );
        })}
      </section>

      <section className="card min-w-0 p-5" aria-labelledby="duo-h">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="duo-h" className="text-[17px] font-semibold tracking-[-0.01em]">
            Amplemarket Duo watches
          </h2>
          <p className="max-w-[62ch] text-[13px] text-ink-3">Set up in Amplemarket, not here. Duo has no read API: picks show up after a rep starts a sequence and the sync runs. Greyed out means inactive: no picks have come in yet.</p>
        </div>
        <ul className="grid gap-x-6 sm:grid-cols-2">
          {duo.map((c) => {
            const active = duoActive(c);
            return (
              <li key={c.code} className="flex items-center gap-3 border-b border-row py-2 text-[13px] last:border-0 sm:[&:nth-last-child(2)]:border-0">
                <span className={cn("w-9 shrink-0 font-mono text-[11px]", active ? "text-ink-4" : "text-ink-4/70")}>{c.code}</span>
                <span className={cn("min-w-0 flex-1 truncate", active ? "text-ink-2" : "text-ink-4")}>{c.name}</span>
                {active ? (
                  <Link href={`/signals?type=${encodeURIComponent(c.code)}`} className="flex shrink-0 items-center gap-1.5 text-[12px] font-medium text-forest hover:text-forest-deep">
                    <span aria-hidden className="size-1.5 rounded-full bg-current" />
                    {num(c.hitsTotal)} picks
                  </Link>
                ) : (
                  <span className="flex shrink-0 items-center gap-1.5 text-[12px] text-ink-4">
                    <span aria-hidden className="size-1.5 rounded-full border border-current" />
                    Inactive
                  </span>
                )}
              </li>
            );
          })}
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
  const ready = isReady(c);
  const on = live && ready;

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
          <Switch checked={on} disabled={!ready || !canSave || pending} onChange={flip} label={ready ? `${c.name} live` : `${c.name}: set up the Duo agent first`} />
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
              <span className={cn(!ready && "opacity-55 grayscale")}>
                <SignalChip grp={c.grp}>{c.code}</SignalChip>
              </span>
              <span className={cn("min-w-0 font-display text-[14px] font-semibold leading-snug xl:truncate", on ? "text-ink" : "text-ink-3")}>{c.name}</span>
            </span>
            <span className={cn("mt-0.5 block text-[12px] xl:truncate", ready ? "text-ink-3" : "text-ink-4")}>{c.source}</span>
            <span className="mt-1 flex flex-wrap gap-x-3 font-mono text-[11.5px] text-ink-3 tabular xl:hidden">
              <span>{c.lastRun ? date(c.lastRun.at, false) : "never run"}</span>
              <span>{num(c.hitsLastRun)} found</span>
              <span>
                {c.strength.toFixed(2)} · {c.half_life_days} d
              </span>
              <span>{c.duo ? `${c.duo.name.replace("Settly · ", "")}${c.duo.connected ? "" : " · waiting for setup"}` : "scoring only"}</span>
            </span>
          </span>
          <span className="hidden min-w-0 xl:block">
            <DuoCell duo={c.duo} cap={c.weekly_cap ?? null} live={live} />
          </span>
          <span className="hidden xl:block">
            <LastRun c={c} />
          </span>
          <span className={cn("hidden text-right font-mono text-[13px] tabular xl:block", ready ? "text-ink" : "text-ink-3")}>{num(c.hitsLastRun)}</span>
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

const STAGES: { stage: Stage; title: string; note: string }[] = [
  { stage: "live", title: "Live", note: "Connected to Amplemarket and already pushing to its Duo agent." },
  { stage: "configured", title: "Configured", note: "Runs in the weekly run. Not pushing to Amplemarket yet, or only used for scoring." },
  { stage: "waiting", title: "Waiting to be configured", note: "Off until its Duo agent exists in Amplemarket. Open a row for the steps." },
];

function isReady(c: SignalConfig) {
  return !c.duo || c.duo.connected;
}

function duoActive(c: SignalConfig) {
  return Boolean(c.kind && c.hitsTotal > 0);
}

function DuoCell({ duo, cap, live }: { duo: SignalConfig["duo"]; cap: number | null; live: boolean }) {
  if (!duo)
    return (
      <span className="block text-[12.5px] text-ink-3">
        Scoring only
        <span className="block text-[11.5px] text-ink-4">Weighs in the Monday list</span>
      </span>
    );
  const state = !duo.connected ? "off" : live ? "on" : "paused";
  const capText = cap != null ? `${cap}/wk` : "no cap";
  return (
    <span className="block min-w-0">
      <span className="block truncate text-[12.5px] text-ink-2">{duo.name.replace("Settly · ", "")}</span>
      <span className={cn("mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-[11.5px]", { on: "text-forest-mid", paused: "text-ink-3", off: "text-ink-3" }[state])}>
        <span aria-hidden className={cn("size-1.5 rounded-full", state === "on" ? "bg-current" : "border border-current")} />
        {{ on: "Connected", paused: "Paused", off: "Waiting for setup" }[state]}
        <span className="text-ink-4">· {capText}</span>
      </span>
      <span className="block truncate text-[11.5px] text-ink-4">
        {state === "off" ? "No agent in Amplemarket yet" : state === "paused" ? "Switched off, not pushed" : duo.lastPush ? `Pushed ${date(duo.lastPush.at, false)} · ${num(duo.lastPush.sent)} sent` : "First push Sun 10:00"}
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
        {c.duo ? c.duo.connected ? <DuoCheck c={c} /> : <DuoSetup c={c} /> : null}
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

function DuoSetup({ c }: { c: SignalConfig }) {
  const agent = c.duo!.name;
  const env = DUO_WEBHOOK_ENV[agent] ?? "DUO_WEBHOOK_…";
  const prompt = `${SHARED_PROMPT}\n\n${AGENT_PROMPT[agent] ?? ""}`.trim();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };
  return (
    <section className="rounded-[12px] border border-line bg-white p-4" aria-label={`Set up ${agent} in Amplemarket`}>
      <h3 className="text-[13px] font-semibold text-ink">Set up in Amplemarket</h3>
      <p className="mt-0.5 text-[12.5px] text-ink-3">This signal switches on by itself once the webhook URL is on the server. Until then nothing is sent.</p>
      <ol className="mt-3 grid gap-2.5">
        {setupSteps(agent, env).map((step, i) => (
          <li key={step.title} className="grid grid-cols-[22px_minmax(0,1fr)] gap-x-2 text-[13px]">
            <span className="grid size-[22px] place-items-center rounded-full bg-shell font-mono text-[11px] text-ink-3 tabular">{i + 1}</span>
            <span className="min-w-0">
              <span className="font-medium text-ink">{step.title}.</span> <span className="text-ink-2">{step.body}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-3 rounded-[10px] bg-shell/70 p-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[12px] font-medium text-ink-2">Prompt for this agent</span>
          <button type="button" onClick={copy} className={cn(btn.secondary, "h-7 px-2.5 text-[12px]")}>
            {copied ? "Copied" : "Copy prompt"}
          </button>
        </div>
        <p className="mt-1.5 max-w-[72ch] whitespace-pre-line text-[12.5px] leading-relaxed text-ink-2">{prompt}</p>
      </div>
      <p className="mt-3 text-[12.5px] text-ink-3">
        <span className="font-medium text-ink-2">Check:</span> after the redeploy this row moves to Configured and shows Connected; after its first push it moves to Live. Open it and press Send test: the agent in Amplemarket should show a signal for Example Company within a minute.
      </p>
    </section>
  );
}

function DuoCheck({ c }: { c: SignalConfig }) {
  const [state, setState] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      const r = await testDuo(c.code);
      setState(r.ok ? { tone: "ok", text: `Duo accepted the test at ${new Date(r.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}. In Amplemarket, open the agent: a signal for Example Company should show up within a minute.` } : { tone: "error", text: r.error });
    });
  return (
    <section className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-line bg-white px-4 py-3" aria-label="Check the Duo connection">
      <span className="min-w-0 max-w-[60ch]">
        <span className="block text-[13px] font-semibold text-ink">Check the connection</span>
        <span aria-live="polite" className={cn("block text-[12.5px]", state?.tone === "error" ? "text-red" : state ? "text-forest-mid" : "text-ink-3")}>
          {state?.text ?? `Sends one example company (example.com) to ${c.duo!.name}. No real company is sent.`}
        </span>
      </span>
      <button type="button" onClick={run} disabled={pending} className={cn(btn.secondary, "h-8 px-3 text-[13px]")}>
        {pending ? "Sending…" : "Send test"}
      </button>
    </section>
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
