"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowSquareOut, CaretDown } from "@phosphor-icons/react";
import { cn } from "cn";
import { fmt } from "@/lib/format";
import { HUBSPOT_RECORD_URL, STAGE_LABEL } from "@/lib/tam";
import { SIGNAL_LABEL, type RadarPayload, type RadarRow } from "@/lib/radar";
import { RadarRings, ringOf, type Ring } from "@/components/radar-rings";
import { RulesChange } from "@/components/rules-change";
import { PushPanel } from "@/components/push-panel";
import { DuoPanel } from "@/components/duo-panel";

type View = Ring | "reengage";
type State = { status: "loading" } | { status: "missing" } | { status: "ready"; data: RadarPayload };

const VIEWS: { key: View; label: string }[] = [
  { key: "list", label: "This week" },
  { key: "reengage", label: "Re-engage" },
  { key: "cooldown", label: "Being worked" },
  { key: "next", label: "Next in line" },
  { key: "out", label: "Left out" },
];

function viewOf(r: RadarRow): View {
  if (r.rank) return "list";
  if (r.status === "reengage") return "reengage";
  return ringOf(r);
}

const EUR = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

function ago(days: number) {
  if (days <= 1) return "today";
  if (days < 14) return `${days} days ago`;
  return `${Math.round(days / 7)} weeks ago`;
}

function weekLabel(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export function RadarList() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [view, setView] = useState<View>("list");
  const [owner, setOwner] = useState<string>("all");
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/radar", { cache: "no-store" });
      if (!res.ok) return setState({ status: "missing" });
      setState({ status: "ready", data: await res.json() });
    } catch {
      setState({ status: "missing" });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch; state is set after the response
    load();
  }, [load]);

  const rows = useMemo(() => (state.status === "ready" ? state.data.rows : []), [state]);
  const counts = useMemo(() => {
    const c: Record<View, number> = { list: 0, reengage: 0, cooldown: 0, next: 0, out: 0 };
    for (const r of rows) c[viewOf(r)]++;
    return c;
  }, [rows]);
  const owners = useMemo(() => {
    const s = new Set(rows.filter((r) => r.rank).map((r) => r.hubspot?.owner || "Unassigned"));
    return ["all", ...[...s].sort((a, b) => (a === "Unassigned" ? 1 : b === "Unassigned" ? -1 : a.localeCompare(b)))];
  }, [rows]);

  if (state.status === "missing") {
    return (
      <div className="surface px-6 py-10">
        <h3 className="text-xl font-semibold">This week’s list has not been built on this machine</h3>
        <p className="mt-2 max-w-[62ch] leading-relaxed text-muted-foreground">
          The list is a local file and is not in the repository. Pull the Amplemarket job data, then build it and reload this page:
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-muted px-4 py-3 font-mono text-[13px] leading-relaxed">python3 data/pipeline/07_radar_week.py 2026-11-30</pre>
      </div>
    );
  }

  const s = state.status === "ready" ? state.data.summary : null;
  const pushed = state.status === "ready" ? state.data.pushed ?? {} : {};
  const visible = rows
    .filter((r) => viewOf(r) === view)
    .sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || (a.re_rank ?? 1e9) - (b.re_rank ?? 1e9) || b.priority - a.priority)
    .filter((r) => view !== "list" || owner === "all" || (r.hubspot?.owner || "Unassigned") === owner);

  return (
    <div>
      <div className="surface grid grid-cols-2 gap-px overflow-hidden bg-border p-0 sm:grid-cols-[repeat(4,1fr)]">
        {[
          { n: s?.tam, label: "Companies on the list", note: "SAM v0, from the IND sponsor register" },
          { n: s?.discovery_pulled, label: "Hiring, found by job search", note: s ? `${fmt(s.discovery_new)} not on the list yet, ${fmt(s.discovery_total)} in Amplemarket` : "" },
          { n: s ? s.sampled + s.checked_search : undefined, label: "Job ads read, company by company", note: s ? `${s.sample_visa} offer visa or relocation help` : "" },
          {
            n: s?.on_list,
            label: "On this week’s list",
            note: s
              ? s.rules === "v1"
                ? `plus ${s.reengage_on_list ?? 0} HubSpot deals to re-engage · ${s.cooldown} being worked or resting`
                : `${s.cooldown} held back by the ${s.cooldown_days}-day cooldown`
              : "",
          },
        ].map((k, i) => (
          <div key={k.label} className="relative bg-card px-5 py-5">
            {i > 0 && <ArrowRight aria-hidden className="absolute -left-2 top-1/2 hidden size-4 -translate-y-1/2 rounded-full bg-card text-faint sm:block" />}
            <p className="tabular font-display text-[32px] font-semibold leading-none text-strong">{k.n === undefined ? <span className="inline-block h-8 w-20 animate-pulse rounded bg-muted align-middle" /> : fmt(k.n)}</p>
            <p className="mt-2 text-[15px] font-medium text-strong">{k.label}</p>
            <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{k.note}</p>
          </div>
        ))}
      </div>

      <div className="mt-6">
        <RadarRings
          rows={rows}
          summary={s}
          active={view === "reengage" ? "list" : view}
          onPick={(ring, key) => {
            const hit = key ? rows.find((r) => r.key === key) : undefined;
            setView(hit ? viewOf(hit) : ring);
            setOwner("all");
            setOpen(key ?? null);
            if (key) requestAnimationFrame(() => document.getElementById(`row-${key}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
          }}
        />
      </div>

      <DuoPanel onChanged={load} />
      <PushPanel owner={owner} onChanged={load} />

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="List status">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={view === v.key}
              onClick={() => {
                setView(v.key);
                setOpen(null);
              }}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97]",
                view === v.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-foreground/25 hover:text-strong",
              )}
            >
              {v.label}
              <span className={cn("tabular ml-1.5 font-normal", view === v.key ? "text-primary-foreground/70" : "text-faint")}>{fmt(counts[v.key])}</span>
            </button>
          ))}
        </div>
        {view === "list" && owners.length > 2 && (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Owner
            <select
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              className="h-9 rounded-lg border border-input bg-card px-2.5 text-sm text-strong outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25"
            >
              {owners.map((o) => (
                <option key={o} value={o}>
                  {o === "all" ? "Everyone" : o}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="surface mt-4 overflow-x-auto">
        <table className="w-full min-w-[980px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-muted/60 text-[13px] text-muted-foreground">
              <th scope="col" className="w-14 px-5 py-3 font-semibold">{view === "list" || view === "reengage" ? "#" : ""}</th>
              <th scope="col" className="px-3 py-3 font-semibold">Company</th>
              <th scope="col" className="px-3 py-3 font-semibold">{view === "list" ? "Why now" : view === "reengage" ? "Why try again now" : "Why not this week"}</th>
              <th scope="col" className="w-20 px-3 py-3 text-right font-semibold">Fit</th>
              <th scope="col" className="w-24 px-3 py-3 text-right font-semibold">Timing</th>
              <th scope="col" className="w-44 px-5 py-3 font-semibold">HubSpot</th>
            </tr>
          </thead>
          <tbody>
            {state.status === "loading" &&
              Array.from({ length: 8 }, (_, i) => (
                <tr key={i} className="border-t border-border">
                  <td className="px-5 py-4" colSpan={6}>
                    <div className="h-4 animate-pulse rounded bg-muted" style={{ width: `${40 + ((i * 29) % 45)}%` }} />
                  </td>
                </tr>
              ))}
            {visible.map((r) => (
              <Fragment key={r.key}>
                <Row r={r} view={view} pushedOn={pushed[r.key]} open={open === r.key} onToggle={() => setOpen(open === r.key ? null : r.key)} />
                {open === r.key && <Detail r={r} />}
              </Fragment>
            ))}
            {state.status === "ready" && visible.length === 0 && (
              <tr className="border-t border-border">
                <td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">
                  No companies here this week.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {s && (
        <p className="mt-3 max-w-[90ch] text-[13px] leading-relaxed text-muted-foreground">
          Week of {weekLabel(s.week_of)}, rules {s.rules ?? "v0"}. Priority is fit × timing. Timing adds up the signals and halves each one every 30 to 60
          days, so an old signal fades on its own. The v1 rules come from a backtest on the last 12 months of wins: they widen who gets in, but fit still
          scores won and lost deals the same, so the ranking leans on timing. Click a row to see how its score was built.
        </p>
      )}

      <RulesChange />
    </div>
  );
}

function Row({ r, view, pushedOn, open, onToggle }: { r: RadarRow; view: View; pushedOn?: string; open: boolean; onToggle: () => void }) {
  const top = r.signals[0];
  return (
    <tr id={`row-${r.key}`} className={cn("scroll-mt-24 cursor-pointer border-t border-border align-top transition-colors duration-150 hover:bg-muted/40", open && "bg-muted/40")} onClick={onToggle}>
      <td className="tabular px-5 py-3.5 font-display text-[17px] font-semibold text-strong">{r.rank ?? (view === "reengage" ? r.re_rank ?? "" : "")}</td>
      <th scope="row" className="px-3 py-3.5 font-medium text-strong">
        <button type="button" aria-expanded={open} onClick={(e) => { e.stopPropagation(); onToggle(); }} className="flex items-start gap-1.5 rounded text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/25">
          <CaretDown aria-hidden weight="bold" className={cn("mt-1 size-3 shrink-0 text-faint transition-transform duration-150 ease-out", open && "rotate-180")} />
          <span>
            {r.name}
            <span className="mt-0.5 flex flex-wrap gap-1 font-normal">
              {r.domain && <span className="text-[13px] text-muted-foreground">{r.domain}</span>}
              {r.sources.includes("s06") ? (
                <span className="rounded-md bg-brand-soft px-1.5 py-px text-[12px] font-medium text-brand-ink">New in NL</span>
              ) : (
                r.new_to_tam && r.lane !== "reengage" && <span className="rounded-md bg-brand-soft px-1.5 py-px text-[12px] font-medium text-brand-ink">New to the list</span>
              )}
              {r.pre_sponsor === "verified" && !r.sources.includes("s06") && (
                <span className="rounded-md bg-brand-soft px-1.5 py-px text-[12px] font-medium text-brand-ink">Not a sponsor yet</span>
              )}
              {pushedOn ? (
                <span className="rounded-md bg-muted px-1.5 py-px text-[12px] font-medium text-strong">Sent to Amplemarket {new Date(pushedOn).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
              ) : (
                r.status === "attempt" && <span className="rounded-md bg-warn-soft px-1.5 py-px text-[12px] font-medium text-strong">Attempt running</span>
              )}
            </span>
          </span>
        </button>
      </th>
      <td className="px-3 py-3.5 text-foreground/85">
        {view === "reengage" ? (
          <>
            <span>{r.reason}</span>
            <span className="block text-[13px] text-muted-foreground">
              {r.deal_amount ? `${EUR.format(r.deal_amount)} deal` : "No amount logged"}
              {r.signals.length > 1 && ` · also: ${r.signals.find((sg) => sg.kind !== "reengage_due" && sg.kind !== "stalled_deal")?.label ?? ""}`}
            </span>
          </>
        ) : view === "list" || view === "next" ? (
          top ? (
            <>
              <span className={cn(top.kind === "visa_ad" && "font-medium text-strong")}>{top.label}</span>
              <span className="block text-[13px] text-muted-foreground">
                {SIGNAL_LABEL[top.kind]} · {ago(top.age)}
              </span>
            </>
          ) : (
            <span className="text-faint">{r.reason}</span>
          )
        ) : (
          <span>{r.reason}</span>
        )}
      </td>
      <td className="tabular px-3 py-3.5 text-right font-medium text-strong">{r.fit}</td>
      <td className="px-3 py-3.5 text-right">
        <span className="tabular font-medium text-strong">{r.timing.toFixed(2)}</span>
      </td>
      <td className="px-5 py-3.5 text-foreground/80">
        {r.hubspot ? (
          <>
            <a href={HUBSPOT_RECORD_URL + r.hubspot.id} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="underline decoration-foreground/25 underline-offset-[3px] transition-colors duration-150 hover:decoration-foreground">
              {STAGE_LABEL[r.hubspot.stage] ?? r.hubspot.stage}
            </a>
            <span className="block text-[13px] text-muted-foreground">{r.hubspot.owner || "No owner"}</span>
          </>
        ) : (
          <span className="text-faint">Not in HubSpot</span>
        )}
      </td>
    </tr>
  );
}

function Detail({ r }: { r: RadarRow }) {
  return (
    <tr className="bg-muted/40">
      <td />
      <td colSpan={5} className="px-3 pb-6 pt-1">
        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div>
            <p className="text-[13px] font-semibold text-strong">Fit {r.fit} of 100</p>
            <ul className="mt-2 space-y-1">
              {r.fit_parts.map((p) => (
                <li key={p.label} className="flex justify-between gap-4 text-[13px] text-foreground/85">
                  <span>{p.label}</span>
                  <span className={cn("tabular", p.points ? "font-medium text-strong" : "text-faint")}>+{p.points}</span>
                </li>
              ))}
            </ul>
            {(r.industry || r.location) && <p className="mt-3 text-[13px] text-muted-foreground">{[r.industry, r.location].filter(Boolean).join(", ")}</p>}
            {r.ind_guess && <p className="mt-1 text-[13px] text-muted-foreground">Check the IND register for “{r.ind_guess}” before calling it a non-sponsor.</p>}
          </div>
          <div>
            <p className="text-[13px] font-semibold text-strong">Timing {r.timing.toFixed(2)}</p>
            {r.signals.length ? (
              <ul className="mt-2 space-y-3">
                {r.signals.map((sg) => (
                  <li key={sg.kind + sg.label} className="text-[13px] leading-relaxed text-foreground/85">
                    <span className="flex justify-between gap-4">
                      <span className="font-medium text-strong">{sg.label}</span>
                      <span className="tabular shrink-0 text-muted-foreground">
                        {sg.strength} × age {sg.age}d = <span className="font-medium text-strong">{sg.weight.toFixed(2)}</span>
                      </span>
                    </span>
                    {sg.snippet && <span className="mt-1 block border-l border-border pl-3 italic text-muted-foreground">“{sg.snippet}”</span>}
                    {sg.url && (
                      <a href={sg.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-brand underline decoration-brand/30 underline-offset-[3px] hover:decoration-brand">
                        Open the ad <ArrowSquareOut aria-hidden className="size-3.5" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[13px] text-muted-foreground">No signal found this week.</p>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}
