"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Change, btn } from "@/components/ledger";
import {
  SECTOR_META,
  type RadarData,
  type RadarDot,
  type Ring,
  type Sector,
  type WeekPulse,
} from "@/lib/overview";
import { date } from "@/lib/format";
import { cn } from "@/lib/utils";

const SECTOR_ORDER: Sector[] = ["sponsor", "hiring", "reengage", "duo"];

const RING_META: Record<Ring, { label: string; note: string }> = {
  week: {
    label: "This week",
    note: "In Paul's or Mahshad's plan for this week, with a signal",
  },
  ready: {
    label: "Ready",
    note: "Signal and fit are there, but not in this week's 100",
  },
  warming: {
    label: "Warming",
    note: "Live signal, but timing or fit is not strong enough yet",
  },
  approaching: {
    label: "Approaching",
    note: "Outside the radar: re-engage due within 4 weeks, or found by Duo with no sequence",
  },
};
const RINGS: Ring[] = ["week", "ready", "warming", "approaching"];

const SIZE = 640;
const C = SIZE / 2;
const R = 228;
const BAND: Record<Ring, [number, number]> = {
  week: [0.05 * R, 0.44 * R],
  ready: [0.44 * R, 0.74 * R],
  warming: [0.74 * R, R],
  approaching: [R + 16, R + 50],
};
const SWEEP_S = 8;
const rad = (deg: number) => (deg * Math.PI) / 180;
const round = (n: number) => Math.round(n * 100) / 100;
const wedge = (from: number, to: number, r: number) =>
  `M${C},${C} L${round(C + r * Math.cos(rad(from)))},${round(C + r * Math.sin(rad(from)))} A${r},${r} 0 0 1 ${round(C + r * Math.cos(rad(to)))},${round(C + r * Math.sin(rad(to)))} Z`;

function hash(s: string, seed = 2166136261) {
  let h = seed;
  for (let i = 0; i < s.length; i++)
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

type Placed = RadarDot & { x: number; y: number; r: number; angle: number };

function place(dots: RadarDot[]): Placed[] {
  const out: Placed[] = [];
  for (const ring of RINGS) {
    for (const sector of SECTOR_ORDER) {
      const inRing = dots
        .filter((d) => d.ring === ring && d.sector === sector)
        .sort((a, b) => b.score - a.score);
      inRing.forEach((d, i) => {
        const pct = inRing.length > 1 ? i / (inRing.length - 1) : 0.5;
        const [lo, hi] = BAND[ring];
        const t = 0.1 + 0.8 * (0.65 * pct + 0.35 * hash(d.id, 7));
        const dist = lo + (hi - lo) * t;
        const angle = SECTOR_META[d.sector].from + 7 + 76 * hash(d.id);
        const size =
          ring === "approaching"
            ? 3.6
            : 3 + Math.max(0, (d.fit ?? 45) - 40) / 14;
        out.push({
          ...d,
          angle,
          r: size,
          x: round(C + dist * Math.cos(rad(angle))),
          y: round(C + dist * Math.sin(rad(angle))),
        });
      });
    }
  }
  return out;
}

const pingDelay = (angle: number) =>
  `${(((((angle % 360) + 360) % 360) / 360) * SWEEP_S - SWEEP_S).toFixed(3)}s`;

const TYPE_ROWS = 7;

export function RadarPlot({
  data,
  reps,
  week,
}: {
  data: RadarData;
  reps: string[];
  week: WeekPulse;
}) {
  const placed = useMemo(() => place(data.dots), [data.dots]);
  const [ring, setRing] = useState<Ring | "all">("all");
  const [sector, setSector] = useState<Sector | null>(null);
  const [peek, setPeek] = useState<Sector | null>(null);
  const [rep, setRep] = useState<string>("all");
  const [selected, setSelected] = useState<string | null>(
    placed.find((p) => p.ring === "week" && p.fresh)?.id ??
      placed[0]?.id ??
      null,
  );
  const [hover, setHover] = useState<string | null>(null);

  const focus = sector ?? peek;
  const visible = (p: Placed) =>
    (ring === "all" || p.ring === ring) &&
    (!focus || p.sector === focus) &&
    (rep === "all" || p.owner === rep);
  const sel = placed.find((p) => p.id === selected) ?? null;
  const tip = placed.find((p) => p.id === hover) ?? null;
  const total = RINGS.reduce((n, r) => n + data.counts[r], 0);
  const freshShown = placed.filter((p) => p.fresh).length;

  return (
    <section className="card grid min-w-0 overflow-hidden lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="relative min-w-0 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-[54ch]">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">
              Radar
            </h2>
            <p className="mt-0.5 text-pretty text-[13px] text-ink-3">
              The closer to the centre, the closer to outreach.{" "}
              {`Showing ${placed.length.toLocaleString("en-GB")} of ${total.toLocaleString("en-GB")} companies, the strongest per sector and ring. `}
              {freshShown
                ? `${freshShown.toLocaleString("en-GB")} of them have a signal from the last 7 days and light up as the sweep passes.`
                : "None of them has a signal from the last 7 days."}
            </p>
          </div>
          <div
            role="group"
            aria-label="Rep"
            className="inline-flex gap-0.5 rounded-[9px] bg-row p-[3px]"
          >
            {["all", ...reps].map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={rep === r}
                onClick={() => setRep(r)}
                className={cn(
                  "press rounded-[7px] px-2.5 py-1 font-display text-[12.5px] font-medium",
                  rep === r
                    ? "bg-white text-ink shadow-[0_1px_2px_rgb(38_45_64/.08)]"
                    : "text-ink-3 hover:text-ink",
                )}
              >
                {r === "all" ? "Both reps" : r}
              </button>
            ))}
          </div>
        </div>

        <div
          role="group"
          aria-label="Ring"
          className="mt-4 flex flex-wrap gap-1.5"
        >
          {(["all", ...RINGS] as const).map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={ring === r}
              title={r === "all" ? undefined : RING_META[r].note}
              onClick={() => setRing(r)}
              className={cn(
                "press inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium",
                ring === r
                  ? "bg-strong text-white"
                  : "bg-row text-ink-2 hover:text-ink",
              )}
            >
              {r === "all" ? "All rings" : RING_META[r].label}
              <span
                className={cn(
                  "tabular",
                  ring === r ? "text-white/70" : "text-ink-4",
                )}
              >
                {(r === "all" ? total : data.counts[r]).toLocaleString("en-GB")}
              </span>
            </button>
          ))}
        </div>

        <div className="relative mx-auto mt-2 aspect-square w-full max-w-[600px]">
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="size-full overflow-visible"
            role="img"
            aria-label={`Radar showing ${placed.length} of ${total} companies in four signal sectors and four readiness rings`}
          >
            <defs>
              <linearGradient id="sweep" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0" stopColor="#0f7a54" stopOpacity="0" />
                <stop offset="1" stopColor="#0f7a54" stopOpacity="0.14" />
              </linearGradient>
              <radialGradient id="disk" cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor="#f1f7f4" />
                <stop offset="1" stopColor="#f8f9fc" />
              </radialGradient>
            </defs>

            <circle
              cx={C}
              cy={C}
              r={BAND.approaching[1]}
              fill="none"
              stroke="#e6eaf3"
              strokeDasharray="2 6"
            />
            <circle cx={C} cy={C} r={R} fill="url(#disk)" stroke="#dfe4ee" />
            {SECTOR_ORDER.map((s) => (
              <path
                key={s}
                d={wedge(SECTOR_META[s].from, SECTOR_META[s].from + 90, R)}
                fill={SECTOR_META[s].color}
                fillOpacity={focus === s ? 0.07 : 0.025}
                className="transition-[fill-opacity] duration-150"
              />
            ))}
            <g className="radar-sweep" aria-hidden>
              <path d={wedge(-34, 0, R)} fill="url(#sweep)" />
              <line
                x1={C}
                y1={C}
                x2={C + R}
                y2={C}
                stroke="#0f7a54"
                strokeOpacity={0.35}
                strokeWidth={1.25}
              />
            </g>
            {[BAND.week[1], BAND.ready[1]].map((r) => (
              <circle
                key={r}
                cx={C}
                cy={C}
                r={r}
                fill="none"
                stroke="#e1e6ef"
              />
            ))}
            {SECTOR_ORDER.map((s) => (
              <line
                key={s}
                x1={C}
                y1={C}
                x2={round(C + (R + 50) * Math.cos(rad(SECTOR_META[s].from)))}
                y2={round(C + (R + 50) * Math.sin(rad(SECTOR_META[s].from)))}
                stroke="#dfe4ee"
                strokeDasharray="3 5"
              />
            ))}
            {RINGS.map((r) => {
              const y = C - (BAND[r][0] + BAND[r][1]) / 2;
              const on = ring === r;
              return (
                <text
                  key={r}
                  x={C + 6}
                  y={y + 3.5}
                  fill={on ? "#1b2233" : "#8a93a8"}
                  fontFamily="var(--font-instrument-sans), sans-serif"
                  fontWeight={on ? 600 : 500}
                  fontSize={10.5}
                  paintOrder="stroke"
                  stroke={r === "approaching" ? "#ffffff" : "#f6f8f9"}
                  strokeWidth={4}
                  className="pointer-events-none"
                >
                  {RING_META[r].label}
                </text>
              );
            })}
            {SECTOR_ORDER.map((s) => {
              const mid = rad(SECTOR_META[s].from + 45);
              const d = R + 76;
              return (
                <text
                  key={s}
                  x={round(C + d * Math.cos(mid))}
                  y={round(C + d * Math.sin(mid) + 4)}
                  textAnchor="middle"
                  fill={focus && focus !== s ? "#8a93a8" : "#36415d"}
                  fontFamily="var(--font-instrument-sans), sans-serif"
                  fontWeight={600}
                  fontSize={13}
                  className="transition-[fill] duration-150"
                >
                  {SECTOR_META[s].label}{" "}
                  <tspan fill="#8a93a8" fontWeight={500}>
                    {data.bySector[s].toLocaleString("en-GB")}
                  </tspan>
                </text>
              );
            })}

            {placed.map((p) =>
              p.fresh ? (
                <circle
                  key={`ping-${p.id}`}
                  cx={p.x}
                  cy={p.y}
                  r={p.r + 1}
                  fill="none"
                  stroke={SECTOR_META[p.sector].color}
                  strokeWidth={1.5}
                  className="radar-ping pointer-events-none"
                  style={{
                    animationDelay: pingDelay(p.angle),
                    visibility: visible(p) ? "visible" : "hidden",
                  }}
                />
              ) : null,
            )}
            {placed.map((p) => {
              const color = SECTOR_META[p.sector].color;
              const isSel = p.id === selected;
              const outside = p.ring === "approaching";
              const on = visible(p);
              return (
                <circle
                  key={p.id}
                  cx={p.x}
                  cy={p.y}
                  r={p.r}
                  fill={outside ? "#ffffff" : color}
                  fillOpacity={
                    outside ? 1 : p.fresh || p.ring === "week" ? 0.92 : 0.5
                  }
                  stroke={isSel ? "#1b2233" : outside ? color : "#ffffff"}
                  strokeWidth={isSel ? 2.5 : outside ? 1.6 : 1.25}
                  opacity={on ? 1 : 0.1}
                  tabIndex={on ? 0 : -1}
                  role="button"
                  aria-label={`${p.name}, ${RING_META[p.ring].label}, ${SECTOR_META[p.sector].label}`}
                  className={cn(
                    "cursor-pointer outline-none transition-opacity duration-150 focus-visible:stroke-[#1b2233]",
                    !on && "pointer-events-none",
                  )}
                  onClick={() => setSelected(p.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(p.id);
                    }
                  }}
                  onMouseEnter={() => setHover(p.id)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(p.id)}
                  onBlur={() => setHover(null)}
                />
              );
            })}
          </svg>
          {tip ? (
            <div
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+12px)] whitespace-nowrap rounded-lg border border-line bg-white px-2.5 py-1.5 text-[12px] shadow-[0_8px_24px_-10px_rgb(38_45_64/.3)]"
              style={{
                left: `${(tip.x / SIZE) * 100}%`,
                top: `${(tip.y / SIZE) * 100}%`,
              }}
            >
              <span className="font-medium">{tip.name}</span>
              <span className="ml-2 text-ink-3">
                {RING_META[tip.ring].label}
              </span>
            </div>
          ) : null}
        </div>

        <ul className="mt-2 flex flex-wrap justify-center gap-1">
          {SECTOR_ORDER.map((s) => (
            <li key={s}>
              <button
                type="button"
                aria-pressed={sector === s}
                onClick={() => setSector(sector === s ? null : s)}
                onMouseEnter={() => setPeek(s)}
                onMouseLeave={() => setPeek(null)}
                title={`Signals ${SECTOR_META[s].codes}`}
                className={cn(
                  "press inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[12.5px]",
                  sector === s
                    ? "bg-row text-ink ring-1 ring-line"
                    : "text-ink-2 hover:bg-row",
                )}
              >
                <span
                  aria-hidden
                  className="size-2 rounded-full"
                  style={{ background: SECTOR_META[s].color }}
                />
                {SECTOR_META[s].label}
                <span className="font-mono text-[11px] text-ink-4">
                  {SECTOR_META[s].codes}
                </span>
              </button>
            </li>
          ))}
          <li>
            <Link
              href="/signal-types"
              className="press inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] text-ink-3 underline-offset-4 hover:text-ink hover:underline"
            >
              Signal setup <ArrowUpRight aria-hidden className="size-3.5" />
            </Link>
          </li>
        </ul>
        {data.backfill ? (
          <p className="mt-3 text-center text-[12px] text-ink-4">
            {data.backfill.toLocaleString("en-GB")} backfill companies in this
            week&apos;s plan have no signal, so they are not on the radar.
          </p>
        ) : null}
      </div>

      <aside className="flex min-w-0 flex-col gap-4 border-t border-line bg-row p-5 lg:border-t-0 lg:border-l">
        <WeekSignals week={week} />
        <hr className="border-line" />
        {sel ? (
          <>
            <div>
              <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] font-medium">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-[3px] text-ink-2 ring-1 ring-line">
                  <span
                    aria-hidden
                    className="size-1.5 rounded-full"
                    style={{ background: SECTOR_META[sel.sector].color }}
                  />
                  {SECTOR_META[sel.sector].label}
                </span>
                <span
                  className={cn(
                    "rounded-full px-2 py-[3px]",
                    sel.ring === "week"
                      ? "bg-forest-soft text-forest-deep"
                      : "bg-white text-ink-3 ring-1 ring-line",
                  )}
                >
                  {RING_META[sel.ring].label}
                </span>
                {sel.fresh ? (
                  <span className="rounded-full bg-white px-2 py-[3px] text-forest-mid ring-1 ring-forest-line">
                    Signal in the last 7 days
                  </span>
                ) : null}
              </div>
              <div className="mt-2.5 font-display text-[20px] font-semibold leading-tight tracking-[-0.02em]">
                {sel.name}
              </div>
              <div className="mt-1 text-[12.5px] text-ink-3">
                {[
                  sel.city,
                  sel.employees
                    ? `${sel.employees.toLocaleString("en-GB")} staff`
                    : null,
                  sel.owner,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Location and size unknown"}
              </div>
            </div>
            <dl className="grid grid-cols-3 rounded-xl border border-line bg-white">
              {(
                [
                  ["Fit", sel.fit != null ? String(sel.fit) : "n/a"],
                  ["Score", sel.score ? sel.score.toFixed(2) : "n/a"],
                  ["Signals", String(sel.signals.length)],
                ] as const
              ).map(([k, v], i) => (
                <div
                  key={k}
                  className={i ? "border-l border-line px-3 py-2" : "px-3 py-2"}
                >
                  <dt className="text-[11.5px] text-ink-3">{k}</dt>
                  <dd className="font-mono text-[20px] tracking-[-0.03em] tabular">
                    {v}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-[12.5px] text-ink-2">
              {sel.why || RING_META[sel.ring].note}
            </p>
            {sel.signals.length ? (
              <div>
                <h3 className="mb-2 text-[12.5px] font-medium text-ink-3">
                  Signals
                </h3>
                <ul className="grid gap-3">
                  {sel.signals.slice(0, 4).map((s, i) => (
                    <li
                      key={`${s.label}-${i}`}
                      className="relative border-l border-line pl-3.5"
                    >
                      <span
                        aria-hidden
                        className="absolute top-1.5 -left-[4px] size-[7px] rounded-full"
                        style={{ background: SECTOR_META[s.sector].color }}
                      />
                      <span className="block text-[12.5px] leading-snug text-ink-2">
                        {s.label}
                      </span>
                      <span className="font-mono text-[11px] text-ink-3">
                        {s.name}, {s.age === 0 ? "today" : `${s.age} days old`}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <Link
              href={`/companies/${encodeURIComponent(sel.id)}`}
              className={`${btn.primary} mt-auto justify-center`}
            >
              Open company <ArrowUpRight aria-hidden className="size-4" />
            </Link>
          </>
        ) : (
          <p className="text-[13px] text-ink-3">
            No companies on the radar yet. Run the pipeline or turn on a signal
            in Signal setup.
          </p>
        )}
      </aside>
    </section>
  );
}

function WeekSignals({ week }: { week: WeekPulse }) {
  const shown = week.types.slice(0, TYPE_ROWS);
  const more = week.types.length - shown.length;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[13px] font-semibold">Signals since Monday {date(week.weekOf, false)}</h3>
        <span className="text-[11.5px] text-ink-4">vs same days last week</span>
      </div>
      {shown.length ? (
        <ul className="mt-2.5 grid gap-2">
          {shown.map((x) => (
            <li
              key={`${x.code}-${x.sector}`}
              className="grid grid-cols-[minmax(0,1fr)_auto_56px] items-center gap-2.5 text-[12.5px]"
            >
              <span
                className="flex min-w-0 items-center gap-2"
                title={`${x.code}: ${x.name}`}
              >
                <span
                  aria-hidden
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: SECTOR_META[x.sector].color }}
                />
                <span className="truncate text-ink-2">{x.name}</span>
              </span>
              <span className="font-mono tabular text-ink">
                {x.now.toLocaleString("en-GB")}
              </span>
              <Change now={x.now} prev={x.prev} className="justify-self-end" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[12.5px] text-ink-3">
          No live signals since Monday or in the same days last week.
        </p>
      )}
      {more > 0 ? (
        <Link
          href="/signals"
          className="mt-2.5 inline-flex items-center gap-1 text-[12px] text-ink-3 underline-offset-4 hover:text-ink hover:underline"
        >
          {more} more signal {more === 1 ? "type" : "types"}{" "}
          <ArrowUpRight aria-hidden className="size-3.5" />
        </Link>
      ) : null}
    </div>
  );
}
