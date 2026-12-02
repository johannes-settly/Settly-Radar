"use client";

import { useMemo, useState } from "react";
import { cn } from "cn";
import { fmt } from "@/lib/format";
import type { RadarRow, RadarSummary } from "@/lib/radar";

export type Ring = "list" | "cooldown" | "next" | "out";

export function ringOf(r: RadarRow): Ring {
  if (r.rank || r.re_rank) return "list";
  if (r.status === "cooldown" || r.status === "attempt") return "cooldown";
  if (r.status === "out") return "out";
  return "next";
}

export function shortName(name: string) {
  return name
    .replace(/\b(B\.?\s?V\.?|N\.?\s?V\.?|Holding|Nederland|Netherlands|Global Content|Group|International)\b\.?/gi, "")
    .replace(/[\s,.-]+$/, "")
    .replace(/\s{2,}/g, " ")
    .trim() || name;
}

const SIZE = 580;
const C = SIZE / 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const RINGS: { key: Ring; label: string; r0: number; r1: number; dot: number; fill: string; text: string; note: (s: RadarSummary) => string }[] = [
  { key: "list", label: "This week", r0: 0, r1: 78, dot: 6.5, fill: "fill-brand", text: "text-brand", note: () => "New accounts ranked by fit × timing, plus HubSpot deals to re-engage." },
  { key: "cooldown", label: "Being worked or resting", r0: 90, r1: 132, dot: 4.5, fill: "fill-warn", text: "text-warn", note: (s) => (s.attempt_days ? `In a ${s.attempt_days}-day attempt, or resting ${s.cooldown_days - s.attempt_days} days after one.` : `Contacted in the last ${s.cooldown_days} days. Comes back on its own.`) },
  { key: "next", label: "Next in line", r0: 144, r1: 206, dot: 3, fill: "fill-muted-foreground", text: "text-muted-foreground", note: () => "Fits, but ranks lower, has no signal yet, or is a HubSpot deal beyond this week's ten." },
  { key: "out", label: "Left out", r0: 218, r1: 240, dot: 3, fill: "fill-faint", text: "text-faint", note: () => "Customer, on the exclusion list, low fit, or the job ad rules out sponsorship." },
];

type Dot = { row: RadarRow; ring: Ring; x: number; y: number; size: number; fill: string };

function place(rows: RadarRow[]): Dot[] {
  const dots: Dot[] = [];
  for (const ring of RINGS) {
    const members = rows.filter((r) => ringOf(r) === ring.key).sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || b.priority - a.priority);
    const n = members.length;
    const inner = ring.r0 + ring.dot + 2;
    const outer = ring.r1 - ring.dot;
    members.forEach((row, i) => {
      const t = (i + 0.5) / n;
      const rad = Math.sqrt(inner * inner + (outer * outer - inner * inner) * t);
      const a = i * GOLDEN - Math.PI / 2;
      dots.push({ row, ring: ring.key, x: C + rad * Math.cos(a), y: C + rad * Math.sin(a), size: ring.dot, fill: ring.fill });
    });
  }
  return dots;
}

export function RadarRings({
  rows,
  summary,
  active,
  onPick,
}: {
  rows: RadarRow[];
  summary: RadarSummary | null;
  active: Ring;
  onPick: (ring: Ring, key?: string) => void;
}) {
  const [hover, setHover] = useState<Dot | null>(null);
  const [lit, setLit] = useState<Set<string> | null>(null);
  const dots = useMemo(() => place(rows), [rows]);

  return (
    <div className="surface grid gap-8 p-6 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:items-start">
      <div className="relative mx-auto aspect-square w-full max-w-[460px] lg:sticky lg:top-24">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="size-full" role="img" aria-label="This week's companies as rings, from this week's list in the centre to companies left out at the edge">
          <circle cx={C} cy={C} r={284} className="fill-muted/40 stroke-faint/60" strokeWidth={1.5} strokeDasharray="3 5" />
          <circle cx={C} cy={C} r={266} className="fill-muted/80 stroke-faint/60" strokeWidth={1.5} />
          {summary && (
            <g pointerEvents="none" textAnchor="middle" className="text-[12.5px] font-semibold tracking-[0.06em] stroke-muted" strokeWidth={4} style={{ paintOrder: "stroke" }}>
              <text x={C} y={C - 275.5} dy="0.35em" className="fill-muted-foreground">TAM · {fmt(summary.tam_all ?? summary.tam)}</text>
              <text x={C} y={C - 257} dy="0.35em" className="fill-muted-foreground">SAM · {fmt(summary.tam)}</text>
            </g>
          )}
          {RINGS.map((g) => (
            <circle
              key={g.key}
              cx={C}
              cy={C}
              r={g.r1 + 5}
              onClick={() => onPick(g.key)}
              className={cn("cursor-pointer stroke-border transition-[fill] duration-150", active === g.key ? "fill-brand-soft/70" : "fill-card hover:fill-muted/70")}
              strokeWidth={1.5}
            />
          )).reverse()}
          <line x1={C} y1={C} x2={C + 238 * Math.cos(-0.95)} y2={C + 238 * Math.sin(-0.95)} className="stroke-brand/35" strokeWidth={1.5} pointerEvents="none" />
          {dots.map((d) => {
            const dim = lit ? !lit.has(d.row.key) : active !== d.ring;
            const isHover = hover?.row.key === d.row.key;
            return (
              <circle
                key={d.row.key}
                cx={d.x}
                cy={d.y}
                r={isHover ? d.size + 2.5 : d.size}
                onMouseEnter={() => setHover(d)}
                onMouseLeave={() => setHover(null)}
                onClick={(e) => {
                  e.stopPropagation();
                  onPick(d.ring, d.row.key);
                }}
                className={cn(
                  d.fill,
                  "cursor-pointer stroke-card transition-[opacity,r] duration-150 ease-out",
                  d.row.status === "wait" && "fill-card stroke-muted-foreground",
                  d.row.re_rank && "fill-card stroke-brand",
                  dim && !isHover ? "opacity-35" : "opacity-100",
                )}
                strokeWidth={d.row.status === "wait" || d.row.re_rank ? 1.5 : 1}
              >
                <title>{d.row.name}</title>
              </circle>
            );
          })}
          {dots
            .filter((d) => d.ring === "list" && (d.row.rank ?? 99) <= 5)
            .map((d) => (
              <text key={d.row.key} x={d.x} y={d.y} dy="0.35em" textAnchor="middle" pointerEvents="none" className="fill-white text-[8px] font-semibold">
                {d.row.rank}
              </text>
            ))}
        </svg>
        {hover && (
          <div
            className="pointer-events-none absolute z-10 w-max max-w-[220px] -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-lg bg-primary px-2.5 py-1.5 text-[12px] leading-snug text-primary-foreground shadow-md"
            style={{ left: `${(hover.x / SIZE) * 100}%`, top: `${(hover.y / SIZE) * 100}%` }}
          >
            <span className="font-semibold">{hover.row.rank ? `${hover.row.rank}. ` : ""}{shortName(hover.row.name)}</span>
            <span className="block text-primary-foreground/70">
              {hover.row.re_rank ? `Re-engage ${hover.row.re_rank} · ` : ""}Fit {hover.row.fit} · timing {hover.row.timing.toFixed(2)}
            </span>
          </div>
        )}
      </div>

      <Funnel rows={rows} summary={summary} active={active} onPick={onPick} onLight={setLit} />
    </div>
  );
}

const RING_DOT: Record<Ring, string> = { list: "bg-brand", cooldown: "bg-warn", next: "bg-muted-foreground", out: "bg-faint" };

type Step =
  | { kind: "stage"; tag: string; label: string; n: number; note: string; ring?: Ring; dash?: boolean; rows?: RadarRow[] }
  | { kind: "drop" | "add"; label: string; n: number; ring?: Ring; rows?: RadarRow[] };

function byPriority(a: RadarRow, b: RadarRow) {
  return (a.rank ?? 1e9) - (b.rank ?? 1e9) || b.priority - a.priority;
}

function Funnel({
  rows,
  summary,
  active,
  onPick,
  onLight,
}: {
  rows: RadarRow[];
  summary: RadarSummary | null;
  active: Ring;
  onPick: (ring: Ring, key?: string) => void;
  onLight: (keys: Set<string> | null) => void;
}) {
  const steps = useMemo<Step[]>(() => {
    if (!summary) return [];
    const pick = (f: (r: RadarRow) => boolean) => rows.filter(f).sort(byPriority);
    const reason = (txt: string) => pick((r) => r.reason === txt);
    const cooldown = pick((r) => r.status === "cooldown" || r.status === "attempt");
    const fresh = rows.filter((r) => !r.key.startsWith("hs:"));
    const s06 = pick((r) => r.sources.includes("s06"));
    const toReengage = pick((r) => r.lane === "reengage" && !r.key.startsWith("hs:"));
    const reTop = rows.filter((r) => r.re_rank).sort((a, b) => (a.re_rank ?? 0) - (b.re_rank ?? 0));
    const noSignal = reason("No signal yet");
    const top = pick((r) => Boolean(r.rank));
    const lower = pick((r) => r.status === "list" && !r.rank);
    const ready = top.length + lower.length;
    const indChecked = fresh.filter((r) => r.sources.includes("ind")).length;
    const v1 = summary.rules === "v1";
    return [
      { kind: "stage", tag: "TAM", label: "On the IND sponsor register", n: summary.tam_all ?? summary.tam, note: "Every company the IND lets hire non-EU staff, as of 3 Nov 2026.", dash: true },
      { kind: "drop", label: "Foreign legal form (Ltd, GmbH, Inc)", n: summary.sam_drop_foreign ?? 0 },
      { kind: "drop", label: "Schools and universities", n: summary.sam_drop_education ?? 0 },
      { kind: "drop", label: "Staffing firms", n: summary.sam_drop_staffing ?? 0 },
      { kind: "drop", label: "Same company group, counted once", n: summary.sam_grouped ?? 0 },
      { kind: "stage", tag: "SAM", label: "Companies we could serve", n: summary.tam, note: "Staff size and head office are not on the register yet, so they rank instead of filter." },
      { kind: "add", label: "Found by Amplemarket job search, not on the register", n: summary.discovery_new, rows: pick((r) => r.new_to_tam && r.sources.includes("job_search")) },
      ...(s06.length ? [{ kind: "add" as const, label: "Announced a Dutch base (NFIA, regional agencies)", n: s06.length, rows: s06 }] : []),
      { kind: "drop", label: "No job data pulled this week", n: summary.tam - indChecked },
      { kind: "stage", tag: "Checked", label: "Checked this week", n: fresh.length, note: `${fmt(indChecked)} from the SAM, ${fmt(summary.discovery_new)} new from job search${s06.length ? `, ${s06.length} new in NL` : ""}.` },
      { kind: "drop", label: "Already a customer", n: reason("Customer").length, ring: "out", rows: reason("Customer") },
      { kind: "drop", label: "On the Amplemarket exclusion list", n: reason("On the Amplemarket exclusion list").length, ring: "out", rows: reason("On the Amplemarket exclusion list") },
      ...(v1 ? [{ kind: "drop" as const, label: "Has a deal in HubSpot: handled in the re-engage lane", n: toReengage.length, rows: toReengage }] : []),
      { kind: "drop", label: v1 ? `In an attempt or resting after one (${summary.attempt_days} + ${summary.cooldown_days - (summary.attempt_days ?? 0)} days)` : `Contacted in the last ${summary.cooldown_days} days`, n: cooldown.length, ring: "cooldown", rows: cooldown },
      { kind: "drop", label: "Job ad rules out visa sponsorship", n: reason("Job ad rules out visa sponsorship").length, ring: "out", rows: reason("Job ad rules out visa sponsorship") },
      { kind: "drop", label: "Fit under 40 of 100", n: reason("Fit under 40").length, ring: "out", rows: reason("Fit under 40") },
      { kind: "drop", label: "No signal that they are hiring now", n: noSignal.length, ring: "next", rows: noSignal },
      { kind: "stage", tag: "Ready", label: "Fit and a reason to call now", n: ready, note: "Ranked by fit × timing." },
      { kind: "drop", label: `Ranked below the top ${summary.list_size}`, n: lower.length, ring: "next", rows: lower },
      { kind: "stage", tag: "SOM", label: "This week’s list", n: top.length, note: "Split between Paul and Mahshad.", ring: "list", rows: top },
      ...(reTop.length ? [{ kind: "add" as const, label: `HubSpot deals to re-engage, of ${fmt(summary.reengage_due ?? reTop.length)} due`, n: reTop.length, ring: "list" as Ring, rows: reTop }] : []),
    ];
  }, [rows, summary]);

  if (!summary) return <div className="h-[460px] animate-pulse rounded-xl bg-muted" />;

  return (
    <ol className="flex flex-col">
      {steps.map((st, i) => {
        const shown = st.rows?.slice(0, st.kind === "stage" ? 8 : 4) ?? [];
        const light = st.rows?.length ? () => onLight(new Set(st.rows!.map((r) => r.key))) : undefined;
        const chips = shown.length > 0 && (
          <span className="mt-1.5 flex flex-wrap gap-1">
            {shown.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPick(ringOf(r), r.key);
                }}
                className="rounded-md border border-border bg-card px-1.5 py-0.5 text-[12px] text-foreground/85 transition-[border-color,color,transform] duration-150 ease-out hover:border-foreground/25 hover:text-strong active:scale-[0.97]"
              >
                {r.rank ? <span className="tabular mr-1 text-faint">{r.rank}</span> : null}
                {shortName(r.name)}
              </button>
            ))}
            {st.rows!.length > shown.length && <span className="px-1 py-0.5 text-[12px] text-faint">+{fmt(st.rows!.length - shown.length)} more</span>}
          </span>
        );

        if (st.kind === "stage") {
          const isSom = st.tag === "SOM";
          return (
            <li
              key={i}
              onMouseEnter={light}
              onMouseLeave={() => onLight(null)}
              onClick={st.ring ? () => onPick(st.ring!) : undefined}
              className={cn(
                "rounded-xl border px-4 py-3",
                isSom ? "border-brand/40 bg-brand-soft/50" : "border-border bg-card",
                st.ring && "cursor-pointer",
                isSom && active === "list" && "ring-2 ring-brand/30",
              )}
            >
              <span className="flex items-baseline gap-3">
                <span className={cn("w-[62px] shrink-0 text-[12px] font-semibold tracking-[0.06em] uppercase", isSom ? "text-brand" : "text-muted-foreground")}>{st.tag}</span>
                <span className="tabular font-display text-[22px] font-semibold leading-none text-strong">{fmt(st.n)}</span>
                <span className="font-medium text-strong">{st.label}</span>
              </span>
              <span className="mt-1 block pl-[74px] text-[13px] leading-snug text-muted-foreground">{st.note}</span>
              {chips && <span className="block pl-[74px]">{chips}</span>}
            </li>
          );
        }

        const add = st.kind === "add";
        return (
          <li
            key={i}
            onMouseEnter={light}
            onMouseLeave={() => onLight(null)}
            onClick={st.ring ? () => onPick(st.ring!) : undefined}
            className={cn(
              "relative ml-[30px] border-l-2 border-dashed border-border py-1.5 pl-[42px] pr-2 transition-colors duration-150",
              st.ring && "cursor-pointer rounded-r-lg hover:bg-muted/60",
              st.ring && active === st.ring && "bg-muted/40",
            )}
          >
            <span className="flex items-baseline gap-2 text-[13px]">
              <span className={cn("tabular w-[64px] shrink-0 text-right font-semibold", add ? "text-brand" : "text-strong")}>
                {add ? "+" : "−"}
                {fmt(st.n)}
              </span>
              <span className="text-foreground/85">{st.label}</span>
              {st.ring && (
                <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[12px] text-muted-foreground">
                  <span aria-hidden className={cn("size-2 rounded-full", RING_DOT[st.ring], st.rows?.[0]?.status === "wait" && "border border-muted-foreground bg-transparent")} />
                  {VIEW_NAME[st.ring]}
                </span>
              )}
            </span>
            {chips && <span className="block pl-[72px]">{chips}</span>}
          </li>
        );
      })}
    </ol>
  );
}

const VIEW_NAME: Record<Ring, string> = { list: "This week", cooldown: "Being worked", next: "Next in line", out: "Left out" };
