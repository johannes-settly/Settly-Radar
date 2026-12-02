import { ArrowRight, CaretDown, Crosshair, Database, Globe, PaperPlaneTilt } from "@phosphor-icons/react/dist/ssr";
import { cn } from "cn";
import {
  DEST_LABEL,
  EARLY_RULES,
  FIELD_GROUPS,
  GATES,
  OUTCOMES,
  PHASES,
  STATES,
  SYS_NAME,
  SYSTEMS,
  ALWAYS_ON,
  AMPLEMARKET_OFF,
  RUNS_ON,
  WEEKLY_RUN,
  AMPLEMARKET_SIGNALS,
  RADAR_SIGNALS,
  SIGNAL_STATUS_LABEL,
  type Outcome,
  type SignalRow,
  type SignalStatus,
  type Role,
  type Sys,
} from "@/data/workflow";

export const sysDot: Record<Sys, string> = {
  web: "bg-faint",
  radar: "bg-brand",
  hubspot: "bg-src-slide",
  amplemarket: "bg-src-amp",
};

export const sysText: Record<Sys, string> = {
  web: "text-faint",
  radar: "text-brand",
  hubspot: "text-src-slide",
  amplemarket: "text-src-amp",
};

const sysRing: Record<Sys, string> = {
  web: "border-faint",
  radar: "border-brand",
  hubspot: "border-src-slide",
  amplemarket: "border-src-amp",
};

function Chip({ children, wrap }: { children: React.ReactNode; wrap?: boolean }) {
  return (
    <span
      className={cn(
        "inline-block rounded-md bg-shell px-1.5 py-0.5 font-mono text-[11px] font-medium leading-snug text-foreground",
        wrap ? "break-words" : "whitespace-nowrap",
      )}
    >
      {children}
    </span>
  );
}

function SysTag({ sys, className }: { sys: Sys; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] text-muted-foreground", className)}>
      <span className={cn("size-2 shrink-0 rounded-full", sysDot[sys])} aria-hidden />
      {SYS_NAME[sys]}
    </span>
  );
}

export function SystemLegend() {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {SYSTEMS.map((s) => (
        <li key={s.key} className="flex gap-2.5">
          <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", sysDot[s.key])} aria-hidden />
          <span>
            <span className="block font-medium text-strong">{s.name}</span>
            <span className="block text-sm leading-snug text-muted-foreground">{s.role}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ── Design A: swimlane timeline ────────────────────────────── */

const LANES: Sys[] = ["web", "radar", "hubspot", "amplemarket"];
const LANE_ICON: Record<Sys, typeof Globe> = { web: Globe, radar: Crosshair, hubspot: Database, amplemarket: PaperPlaneTilt };
const SHORT: Record<Sys, string> = { web: "Web", radar: "Radar", hubspot: "HubSpot", amplemarket: "Amplemarket" };

const sysStroke: Record<Sys, string> = {
  web: "stroke-faint",
  radar: "stroke-brand",
  hubspot: "stroke-src-slide",
  amplemarket: "stroke-src-amp",
};

const sysFill: Record<Sys, string> = {
  web: "fill-faint",
  radar: "fill-brand",
  hubspot: "fill-src-slide",
  amplemarket: "fill-src-amp",
};

const SLOT = 72;
const PAD = 16;
const LABEL_W = 168;
const H = 284;
const NUM_Y = 70;
const LANE_Y = [112, 158, 204, 250];

let counter = 0;
let cursor = LABEL_W;
const LAYOUT = PHASES.map((p) => {
  const x0 = cursor;
  const w = p.steps.length * SLOT + PAD * 2;
  cursor += w;
  return { ...p, x0, w, steps: p.steps.map((s, i) => ({ ...s, n: ++counter, x: x0 + PAD + SLOT * i + SLOT / 2 })) };
});
const W = cursor + 10;
const pctX = (x: number) => `${(x / W) * 100}%`;
const pctY = (y: number) => `${(y / H) * 100}%`;
const laneY = (s: Sys) => LANE_Y[LANES.indexOf(s)];

function StepMark({ s }: { s: (typeof LAYOUT)[number]["steps"][number] }) {
  const ya = laneY(s.from);
  const yb = laneY(s.to);
  const top = Math.min(ya, yb);
  return (
    <g>
      <title>{`${s.n}. ${SHORT[s.from]}${s.from === s.to ? "" : ` → ${SHORT[s.to]}`}: ${s.title}`}</title>
      <line x1={s.x} x2={s.x} y1={NUM_Y + 10} y2={top - (s.from === s.to ? 11 : 5)} className="stroke-border" strokeDasharray="2 3" />
      <circle cx={s.x} cy={NUM_Y} r={10} className="fill-strong" />
      <text x={s.x} y={NUM_Y + 4} textAnchor="middle" className="fill-background font-mono text-[11px] font-medium">
        {s.n}
      </text>
      {s.from === s.to ? (
        <>
          <rect x={s.x - 11} y={ya - 11} width={22} height={22} rx={6} className={cn("fill-card", sysStroke[s.from])} strokeWidth={2} />
          <circle cx={s.x} cy={ya} r={4} className={sysFill[s.from]} />
        </>
      ) : (
        <>
          <line x1={s.x} x2={s.x} y1={ya} y2={yb - Math.sign(yb - ya) * 8} className={sysStroke[s.from]} strokeWidth={2.25} strokeLinecap="round" />
          <circle cx={s.x} cy={ya} r={4.5} className={sysFill[s.from]} />
          <path
            d={`M${s.x - 5.5} ${yb - Math.sign(yb - ya) * 10} L${s.x + 5.5} ${yb - Math.sign(yb - ya) * 10} L${s.x} ${yb} Z`}
            className={sysFill[s.from]}
          />
        </>
      )}
    </g>
  );
}

export function SequenceDesign() {
  return (
    <>
      <div className="surface overflow-x-auto">
        <div className="relative min-w-[760px]">
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" aria-hidden>
            {LAYOUT.map((p, i) =>
              i % 2 === 1 ? <rect key={p.key} x={p.x0} y={0} width={p.w} height={H} className="fill-shell" /> : null,
            )}
            {LANE_Y.map((y, i) => (
              <line key={i} x1={LABEL_W - 8} x2={W} y1={y} y2={y} className="stroke-border" strokeWidth={1.5} />
            ))}
            {LAYOUT.flatMap((p) => p.steps.map((s) => <StepMark key={s.n} s={s} />))}
          </svg>

          {LAYOUT.map((p) => (
            <div key={p.key} className="absolute top-0 px-3 pt-3" style={{ left: pctX(p.x0), width: pctX(p.w) }}>
              <span className="block font-display text-[14px] font-semibold leading-tight text-strong">{p.when}</span>
              <span className="block truncate text-[12px] leading-snug text-muted-foreground" title={p.cadence}>
                {p.cadence}
              </span>
            </div>
          ))}

          {LANES.map((s, i) => {
            const Icon = LANE_ICON[s];
            return (
              <div
                key={s}
                className="absolute left-4 flex -translate-y-1/2 items-center gap-2"
                style={{ top: pctY(LANE_Y[i]) }}
              >
                <span className="grid size-7 place-items-center rounded-full border border-border bg-card">
                  <Icon size={14} weight="bold" className={sysText[s]} aria-hidden />
                </span>
                <span className="text-sm font-medium text-strong">{SHORT[s]}</span>
              </div>
            );
          })}
        </div>
      </div>

      <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px] text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <svg width="26" height="10" viewBox="0 0 26 10" aria-hidden>
            <circle cx="4" cy="5" r="3.5" className="fill-strong" />
            <line x1="4" x2="18" y1="5" y2="5" className="stroke-strong" strokeWidth="2" />
            <path d="M17 0.5 L25 5 L17 9.5 Z" className="fill-strong" />
          </svg>
          Data moves from one system to another; colour is the sender
        </span>
        <span className="inline-flex items-center gap-2">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
            <rect x="1" y="1" width="12" height="12" rx="4" className="fill-card stroke-strong" strokeWidth="1.5" />
            <circle cx="7" cy="7" r="2.5" className="fill-strong" />
          </svg>
          The system works something out itself
        </span>
      </p>

      <ol className="mt-8 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
        {LAYOUT.map((p) => (
          <li key={p.key}>
            <h3 className="border-b border-border pb-2 text-[15px] font-semibold">{p.when}</h3>
            <ol className="mt-3 space-y-4">
              {p.steps.map((s) => (
                <li key={s.n} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2">
                  <span className="tabular grid size-5 place-items-center rounded-full bg-strong font-mono text-[11px] font-medium text-background">
                    {s.n}
                  </span>
                  <span>
                    <span className="flex flex-wrap items-center gap-1 text-[12px] text-muted-foreground">
                      <span className={cn("size-2 rounded-full", sysDot[s.from])} aria-hidden />
                      {SHORT[s.from]}
                      {s.from !== s.to && (
                        <>
                          <ArrowRight size={10} weight="bold" aria-label="to" />
                          <span className={cn("size-2 rounded-full", sysDot[s.to])} aria-hidden />
                          {SHORT[s.to]}
                        </>
                      )}
                    </span>
                    <span className="mt-0.5 block text-sm font-medium leading-snug text-strong">{s.title}</span>
                    <span className="mt-1.5 flex flex-wrap gap-1">
                      {s.fields.map((f) => (
                        <Chip key={f} wrap>
                          {f}
                        </Chip>
                      ))}
                    </span>
                    {s.note && <span className="mt-1 block text-[12px] leading-snug text-muted-foreground">{s.note}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
    </>
  );
}

/* ── Design B: account lifecycle ────────────────────────────── */

const SCALE = 365;
const at = (d: number) => `${(d / SCALE) * 100}%`;
const TICKS = [
  { d: 0, l: "0" },
  { d: 91, l: "3 mo" },
  { d: 182, l: "6 mo" },
  { d: 274, l: "9 mo" },
  { d: 365, l: "1 yr" },
];

function WaitBar({ o }: { o: Outcome }) {
  return (
    <div className="relative h-5" role="img" aria-label={o.waitLabel}>
      <span aria-hidden className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
      <span aria-hidden className="absolute top-0 bottom-0 border-l border-dashed border-brand/70" style={{ left: at(30) }} />
      {o.wait === "open" && (
        <span
          aria-hidden
          className="absolute inset-y-1.5 left-0 right-0 rounded-full [background:repeating-linear-gradient(-45deg,var(--color-strong)_0_2px,transparent_2px_6px)] opacity-25"
        />
      )}
      {o.wait === "never" && (
        <>
          <span aria-hidden className="absolute inset-y-[7px] left-0 right-0 rounded-full bg-strong/80" />
          <span aria-hidden className="absolute -right-1 top-1/2 size-3 -translate-y-1/2 rounded-full border-2 border-strong bg-card" />
        </>
      )}
      {typeof o.wait === "object" && (
        <>
          <span aria-hidden className="absolute inset-y-[7px] left-0 rounded-full bg-strong/15" style={{ width: at(o.wait.from) }} />
          {o.wait.to > o.wait.from && (
            <span
              aria-hidden
              className="absolute inset-y-[7px] rounded-full bg-strong/40"
              style={{ left: at(o.wait.from), width: at(o.wait.to - o.wait.from) }}
            />
          )}
          <span aria-hidden className="absolute top-1/2 size-2.5 -translate-1/2 rounded-full bg-strong" style={{ left: at(o.wait.from) }} />
          {o.wait.to > o.wait.from && (
            <span aria-hidden className="absolute top-1/2 size-2.5 -translate-1/2 rounded-full bg-strong" style={{ left: at(o.wait.to) }} />
          )}
        </>
      )}
    </div>
  );
}

export function LifecycleDesign() {
  return (
    <>
      <div className="surface overflow-hidden">
        <ol className="grid lg:grid-cols-4">
          {STATES.map((s, i) => (
            <li key={s.key} className={cn("relative p-5", i > 0 && "border-t border-border lg:border-t-0 lg:border-l")}>
              {i > 0 && (
                <span
                  aria-hidden
                  className="absolute -top-3.5 left-5 hidden size-7 place-items-center rounded-full border border-border bg-card text-muted-foreground lg:-left-3.5 lg:top-5 lg:grid"
                >
                  <ArrowRight size={13} weight="bold" />
                </span>
              )}
              <SysTag sys={s.sys} />
              <h3 className="mt-2 text-lg font-semibold leading-tight">{s.label}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.note}</p>
            </li>
          ))}
        </ol>
        <p className="flex items-center gap-2 border-t border-border bg-shell px-5 py-3 text-sm font-medium text-strong">
          <CaretDown size={14} weight="bold" aria-hidden className="text-muted-foreground" />
          When the sequence ends, the outcome sets the next possible contact
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-sm">
            <thead>
              <tr className="align-bottom">
                <th className="w-[220px] px-5 py-3 font-medium text-muted-foreground">Outcome</th>
                <th className="w-[120px] px-3 py-3 font-medium text-muted-foreground">Goes to</th>
                <th className="w-[280px] px-4 py-3 font-medium text-muted-foreground">
                  <span className="sr-only">Wait until next contact</span>
                  <span aria-hidden className="relative block h-9">
                    <span className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[11px] font-medium text-brand" style={{ left: at(30) }}>
                      30-day floor
                    </span>
                    {TICKS.map((t, i) => (
                      <span
                        key={t.d}
                        className={cn(
                          "absolute bottom-0 whitespace-nowrap text-xs",
                          i === 0 ? "translate-x-0" : i === TICKS.length - 1 ? "-translate-x-full" : "-translate-x-1/2",
                        )}
                        style={{ left: at(t.d) }}
                      >
                        {t.l}
                      </span>
                    ))}
                  </span>
                </th>
                <th className="px-5 py-3 font-medium text-muted-foreground">Decided by</th>
                <th className="w-[200px] px-5 py-3 font-medium text-muted-foreground">Back earlier?</th>
              </tr>
            </thead>
            <tbody>
              {OUTCOMES.map((o) => (
                <tr key={o.label} className="border-t border-border align-top">
                  <th scope="row" className="px-5 py-3.5 font-normal">
                    <span className="block font-medium text-strong">{o.label}</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{o.how}</span>
                  </th>
                  <td className="px-3 py-3.5">
                    <span className="inline-block rounded-md border border-border px-2 py-0.5 text-[13px] font-medium text-strong">
                      {DEST_LABEL[o.dest]}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <WaitBar o={o} />
                    <span className="mt-1 block text-[12px] leading-snug text-muted-foreground">{o.waitLabel}</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="flex flex-wrap gap-1">
                      {o.fields.map((f) => (
                        <Chip key={f}>{f}</Chip>
                      ))}
                    </span>
                    <SysTag sys={o.sys} className="mt-1.5" />
                  </td>
                  <td className="px-5 py-3.5 leading-snug">{o.early}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="surface p-6">
          <h3 className="text-lg font-semibold">Back on the list before the date</h3>
          <p className="mt-1 text-sm text-muted-foreground">Only for “no reply” and lost deals, and only when all four hold.</p>
          <ol className="mt-4 space-y-3">
            {EARLY_RULES.map((r, i) => (
              <li key={r.field} className="grid grid-cols-[1.5rem_1fr] gap-x-2">
                <span className="tabular font-mono text-[13px] text-muted-foreground">{i + 1}</span>
                <span>
                  <span className="block leading-snug">{r.rule}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-2">
                    <Chip>{r.field}</Chip>
                    <SysTag sys={r.sys} />
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div className="surface p-6">
          <h3 className="text-lg font-semibold">Each new attempt needs a new reason</h3>
          <p className="mt-2 leading-relaxed text-muted-foreground">
            At most 3 attempts per company in 12 months. The next one must use a different signal than{" "}
            <Chip>radar_last_signal_used</Chip>, or a different person. With 120-day cooldowns, ~1,250 companies give about 70 a week.
          </p>
        </div>
      </div>
    </>
  );
}

/* ── Design C: field map ────────────────────────────────────── */

function RoleMark({ role, sys }: { role: Role; sys: Sys }) {
  if (!role) return <span className="text-faint" aria-label="Not used">–</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden
        className={cn("size-3 rounded-full border-2", sysRing[sys], role === "sets" ? sysDot[sys] : "bg-card")}
      />
      <span className={cn("text-[13px]", role === "sets" ? "font-medium text-strong" : "text-muted-foreground")}>
        {role === "sets" ? "Sets" : "Reads"}
      </span>
    </span>
  );
}

export function FieldMapDesign() {
  const cols: Exclude<Sys, "web">[] = ["radar", "hubspot", "amplemarket"];
  return (
    <>
      <div className="surface overflow-hidden">
        <div className="border-b border-border bg-shell px-5 py-3">
          <h3 className="text-[15px] font-semibold">The Monday check, in order</h3>
          <p className="text-[13px] text-muted-foreground">Radar runs it Sunday night. A company must pass all eight to be contacted again.</p>
        </div>
        <ol>
          {GATES.map((g, i) => (
            <li
              key={g.check}
              className="grid grid-cols-[2rem_1fr] gap-x-3 gap-y-2 border-t border-border px-5 py-3.5 first:border-t-0 md:grid-cols-[2rem_minmax(0,1.1fr)_minmax(0,1fr)_9rem] md:items-baseline"
            >
              <span className="tabular grid size-7 place-items-center rounded-full bg-shell font-mono text-[13px] font-medium text-strong">
                {i + 1}
              </span>
              <span>
                <span className="block font-medium text-strong">{g.check}</span>
                <span className="block text-[13px] leading-snug text-muted-foreground">If not: {g.fail}</span>
              </span>
              <span className="col-start-2 flex flex-wrap gap-1 md:col-start-auto">
                {g.fields.map((f) => (
                  <Chip key={f}>{f}</Chip>
                ))}
              </span>
              <SysTag sys={g.sys} className="col-start-2 md:col-start-auto" />
            </li>
          ))}
          <li className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-t border-border bg-brand-soft px-5 py-3.5 text-[15px] text-strong">
            <span className="font-medium">Then:</span> rank by <Chip>radar_priority</Chip>, keep <Chip>hubspot_owner_id</Chip>, cut at ~35
            companies per rep.
          </li>
        </ol>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-full border-2 border-strong bg-strong" aria-hidden /> Sets the value (source of truth)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-full border-2 border-strong bg-card" aria-hidden /> Reads a copy
        </span>
      </div>

      <div className="surface mt-3 overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-shell">
              <th className="w-[230px] px-5 py-3 font-medium text-muted-foreground">Field</th>
              {cols.map((c) => (
                <th key={c} className="w-[120px] px-3 py-3 font-medium">
                  <SysTag sys={c} className="font-medium text-strong" />
                </th>
              ))}
              <th className="w-[130px] px-3 py-3 font-medium text-muted-foreground">Updated</th>
              <th className="px-5 py-3 font-medium text-muted-foreground">What it decides</th>
            </tr>
          </thead>
          {FIELD_GROUPS.map((grp) => (
            <tbody key={grp.label}>
              <tr className="border-t border-border">
                <th colSpan={6} scope="colgroup" className="px-5 pt-4 pb-1.5 font-display text-[15px] font-semibold text-strong">
                  {grp.label}
                </th>
              </tr>
              {grp.rows.map((r) => (
                <tr key={r.name} className="align-top transition-colors duration-150 hover:bg-shell/60">
                  <th scope="row" className="px-5 py-2.5 font-normal">
                    <span className="block font-medium text-strong">{r.label}</span>
                    <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground">{r.name}</span>
                  </th>
                  {cols.map((c) => (
                    <td key={c} className="px-3 py-2.5">
                      <RoleMark role={r.roles[c]} sys={c} />
                    </td>
                  ))}
                  <td className="px-3 py-2.5 text-muted-foreground">{r.cadence}</td>
                  <td className="px-5 py-2.5 leading-snug">
                    {r.gate && (
                      <span className="tabular mr-2 inline-grid size-5 place-items-center rounded-full bg-strong font-mono text-[11px] font-medium text-background align-[1px]">
                        <span className="sr-only">Gate </span>
                        {r.gate}
                      </span>
                    )}
                    {r.decides}
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </>
  );
}

/* ── Signal split: who spots which signal ──────────────────── */

const statusStyle: Record<SignalStatus, string> = {
  on: "bg-shell text-muted-foreground",
  upgraded: "bg-shell text-strong",
  first: "bg-brand text-background",
  next: "border border-border text-muted-foreground",
};

function SignalList({ rows, sys }: { rows: SignalRow[]; sys: Sys }) {
  return (
    <ol className="divide-y divide-border border-y border-border">
      {rows.map((s) => (
        <li key={s.name} className="grid gap-1 py-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h4 className="text-[16px] font-semibold text-strong">{s.name}</h4>
            <span className={cn("rounded-full px-2 py-0.5 text-[12px] font-medium", statusStyle[s.status])}>{SIGNAL_STATUS_LABEL[s.status]}</span>
          </div>
          <p className="text-[14px] leading-snug text-foreground/85">{s.fires}</p>
          <p className="text-[13px] leading-snug text-muted-foreground">
            <span className={cn("font-medium", sysText[sys])}>{sys === "radar" ? "Behind it: " : "Why: "}</span>
            {s.why}
            {s.note && ` · ${s.note}`}
          </p>
        </li>
      ))}
    </ol>
  );
}

export function SignalSplit() {
  return (
    <div className="grid gap-10">
      <div className="surface grid gap-4 px-5 py-5 sm:grid-cols-3 sm:px-6">
        <div>
          <p className="eyebrow">Who</p>
          <p className="mt-1 text-[15px] leading-snug text-strong">
            <span className="text-brand">Radar</span> decides which companies are Settly’s market: IND sponsors, pre-sponsors and our own deals.
          </p>
        </div>
        <div>
          <p className="eyebrow">When</p>
          <p className="mt-1 text-[15px] leading-snug text-strong">
            <span className="text-src-amp">Amplemarket</span> watches those companies for generic moments: hiring, growth, news, funding, new HR lead.
          </p>
        </div>
        <div>
          <p className="eyebrow">Settly-only</p>
          <p className="mt-1 text-[15px] leading-snug text-strong">
            <span className="text-brand">Radar</span> adds five signals Amplemarket can’t see. Duo then finds the HR contact and drafts the message.
          </p>
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-strong">
            <span className={cn("size-2.5 rounded-full", sysDot.amplemarket)} aria-hidden />
            From Amplemarket
            <span className="font-normal text-muted-foreground">Duo’s own agents</span>
          </h3>
          <div className="mt-3">
            <SignalList rows={AMPLEMARKET_SIGNALS} sys="amplemarket" />
          </div>
          <p className="mt-3 text-[13px] leading-snug text-muted-foreground">{AMPLEMARKET_OFF}</p>
        </div>
        <div>
          <h3 className="flex items-center gap-2 text-lg font-semibold text-strong">
            <span className={cn("size-2.5 rounded-full", sysDot.radar)} aria-hidden />
            From Radar
            <span className="font-normal text-muted-foreground">our custom worker</span>
          </h3>
          <div className="mt-3">
            <SignalList rows={RADAR_SIGNALS} sys="radar" />
          </div>
          <p className="mt-3 text-[13px] leading-snug text-muted-foreground">
            Each is its own Duo agent, so Duo’s stats show which signal books meetings. Max 15 companies per agent a week; a company is not sent again for 90 days.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── Weekly loop: the automated Sunday run ─────────────────── */

export function WeeklyLoop() {
  return (
    <div>
      <ol className="relative">
        {WEEKLY_RUN.map((s, i) => {
          const last = i === WEEKLY_RUN.length - 1;
          return (
            <li key={s.title} className="relative grid grid-cols-[1.25rem_1fr] gap-x-3 sm:grid-cols-[7rem_2rem_1fr] sm:gap-x-4">
              <p className="tabular hidden pt-0.5 text-right font-mono text-[12px] font-medium uppercase leading-6 tracking-wide text-muted-foreground sm:block">{s.when}</p>
              <div className="relative flex justify-center" aria-hidden>
                {!last && <span className="absolute top-6 bottom-0 w-px bg-foreground/20" />}
                <span
                  className={cn(
                    "relative mt-1.5 size-3 rounded-full ring-4 ring-background",
                    s.topUp ? "bg-strong" : i < 4 ? "bg-brand" : "bg-src-amp",
                  )}
                />
              </div>
              <div className={cn("min-w-0", last ? "pb-0" : "pb-9")}>
                <p className="tabular font-mono text-[12px] font-medium uppercase leading-6 tracking-wide text-muted-foreground sm:hidden">{s.when}</p>
                <h3 className="text-[18px] font-semibold leading-6 text-strong">{s.title}</h3>
                <p className="mt-1.5 max-w-[62ch] text-[15px] leading-relaxed text-foreground/85">{s.does}</p>
                {s.topUp && (
                  <div className="mt-3 inline-grid max-w-full grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 rounded-xl border border-border bg-card px-4 py-3 text-[14px] shadow-[0_1px_2px_rgb(27_34_51/0.05),0_4px_12px_-6px_rgb(27_34_51/0.12)]">
                    <span className="col-span-2 text-muted-foreground">30 new companies reached?</span>
                    <span className="font-medium text-brand">Yes</span>
                    <span className="text-foreground/85">Done. Reps start Monday with the signals alone.</span>
                    <span className="font-medium text-strong">No</span>
                    <span className="text-foreground/85">Fill the gap from the base list, best fit first.</span>
                  </div>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  {s.systems.map((k) => (
                    <SysTag key={k} sys={k} />
                  ))}
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-strong">
                    <ArrowRight aria-hidden className="size-3.5 text-muted-foreground" />
                    {s.out}
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-10 max-w-[70ch] border-t border-border pt-5 text-[14px] leading-relaxed text-muted-foreground">{ALWAYS_ON}</p>
    </div>
  );
}

export function RunsOn() {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="w-full min-w-[640px] border-collapse text-left text-[14px]">
        <thead>
          <tr className="border-b border-border text-[13px] text-muted-foreground">
            <th scope="col" className="w-32 py-3 pr-4 font-medium"></th>
            <th scope="col" className="py-3 pr-6 font-medium">Today, on this laptop</th>
            <th scope="col" className="py-3 font-medium text-strong">On Vercel</th>
          </tr>
        </thead>
        <tbody>
          {RUNS_ON.map((r) => (
            <tr key={r.part} className="border-b border-border align-top">
              <th scope="row" className="py-3.5 pr-4 font-semibold text-strong">{r.part}</th>
              <td className="py-3.5 pr-6 leading-snug text-muted-foreground">{r.now}</td>
              <td className="py-3.5 leading-snug text-foreground">{r.vercel}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
