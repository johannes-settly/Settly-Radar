"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { GROUP_DOT, btn } from "@/components/ledger";
import type { Group, Status } from "@/lib/types";

export type RadarPoint = {
  id: string;
  name: string;
  city: string | null;
  employees: number | null;
  fit: number;
  timing: number;
  priority: number;
  group: Group;
  status: Status;
  fitParts: { label: string; points: number }[];
  signals: { label: string; type: string; grp: Group; age: number; weight: number }[];
};

const SECTORS: Record<"hiring" | "sponsor" | "reengage", { from: number; to: number; label: string; color: string }> = {
  hiring: { from: -90, to: 30, label: "Hiring", color: GROUP_DOT.hiring },
  sponsor: { from: 30, to: 150, label: "Sponsor register", color: GROUP_DOT.sponsor },
  reengage: { from: 150, to: 270, label: "Re-engage", color: GROUP_DOT.reengage },
};
const sectorOf = (g: Group) => (g === "sponsor" || g === "reengage" ? g : "hiring");
const SIZE = 600;
const C = SIZE / 2;
const R = 236;
const rad = (deg: number) => (deg * Math.PI) / 180;
const wedge = (from: number, to: number, r: number) =>
  `M${C},${C} L${C + r * Math.cos(rad(from))},${C + r * Math.sin(rad(from))} A${r},${r} 0 0 1 ${C + r * Math.cos(rad(to))},${C + r * Math.sin(rad(to))} Z`;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

export function RadarPlot({ points, compact = false }: { points: RadarPoint[]; compact?: boolean }) {
  const [selected, setSelected] = useState(points[0]?.id ?? null);
  const [hover, setHover] = useState<string | null>(null);

  const { placed, rings } = useMemo(() => {
    const ps = points.map((p) => p.priority);
    const hi = Math.ceil(Math.max(...ps, 0.1) * 20) / 20;
    const lo = Math.max(0, Math.floor(Math.min(...ps, hi - 0.05) * 20) / 20);
    const span = Math.max(0.05, hi - lo);
    const toR = (p: number) => R * (0.08 + 0.9 * ((hi - p) / span));
    const placed = points.map((p) => {
      const s = SECTORS[sectorOf(p.group)];
      const ang = s.from + 9 + (s.to - s.from - 18) * hash(p.id);
      const r = toR(p.priority);
      return { ...p, x: C + r * Math.cos(rad(ang)), y: C + r * Math.sin(rad(ang)), size: 3.5 + Math.max(0, p.fit - 40) / 9, color: s.color };
    });
    const rings = [0.25, 0.5, 0.75, 1].map((f) => ({ r: R * f, p: hi - ((f - 0.08) / 0.9) * span }));
    return { placed, rings };
  }, [points]);

  const sel = placed.find((p) => p.id === selected) ?? null;
  const tip = placed.find((p) => p.id === hover) ?? null;
  const order = [...placed].sort((a, b) => (a.id === selected ? 1 : b.id === selected ? -1 : b.size - a.size));

  return (
    <div className="card grid min-w-0 overflow-hidden lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="relative min-w-0 p-5 sm:p-6">
        <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Radar</h2>
            <p className="mt-0.5 text-[13px] text-ink-3">Closer to the centre is higher priority. Dot size is fit.</p>
          </div>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-2">
            {Object.values(SECTORS).map((s) => (
              <li key={s.label} className="flex items-center gap-2">
                <span aria-hidden className="size-2 rounded-full" style={{ background: s.color }} />
                {s.label}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative mx-auto aspect-square w-full max-w-[560px]">
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="size-full overflow-visible" role="img" aria-label={`Radar plot of ${points.length} companies by priority and signal type`}>
            <defs>
              <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#0f7a54" stopOpacity="0" />
                <stop offset="1" stopColor="#0f7a54" stopOpacity="0.1" />
              </linearGradient>
            </defs>
            <circle cx={C} cy={C} r={R} fill="#f8f9fc" />
            {Object.values(SECTORS).map((s) => (
              <path key={`t${s.from}`} d={wedge(s.from, s.to, R)} fill={s.color} fillOpacity={0.035} />
            ))}
            <path className="radar-sweep" d={wedge(-28, 0, R)} fill="url(#sweep)" />
            {rings.map((g) => (
              <circle key={g.r} cx={C} cy={C} r={g.r} fill="none" stroke="#e6eaf3" />
            ))}
            {Object.values(SECTORS).map((s) => (
              <line key={s.from} x1={C} y1={C} x2={C + R * Math.cos(rad(s.from))} y2={C + R * Math.sin(rad(s.from))} stroke="#dfe4ee" strokeDasharray="3 5" />
            ))}
            {rings.map((g) => (
              <g key={`l${g.r}`} transform={`translate(${C - 6},${C - g.r})`}>
                <rect x={-36} y={-9} width={34} height={17} rx={4} fill="#ffffff" stroke="#e6eaf3" />
                <text x={-19} y={4} textAnchor="middle" fill="#5c6e9e" fontFamily="var(--font-roboto-mono), monospace" fontSize={10.5}>
                  {g.p.toFixed(2)}
                </text>
              </g>
            ))}
            {Object.values(SECTORS).map((s) => {
              const mid = rad((s.from + s.to) / 2);
              return (
                <text key={s.label} x={C + (R + 30) * Math.cos(mid)} y={C + (R + 30) * Math.sin(mid) + 4} textAnchor="middle" fill="#36415d" fontFamily="var(--font-instrument-sans), sans-serif" fontWeight={600} fontSize={13}>
                  {s.label}
                </text>
              );
            })}
            {order.map((p) => {
              const live = p.status === "list" || p.status === "reengage";
              return (
                <circle
                  key={p.id}
                  cx={p.x}
                  cy={p.y}
                  r={p.size}
                  fill={p.color}
                  fillOpacity={live ? 0.85 : 0.3}
                  stroke={p.id === selected ? "#1b2233" : "#ffffff"}
                  strokeWidth={p.id === selected ? 2.5 : 1.5}
                  tabIndex={0}
                  role="button"
                  aria-label={`${p.name}, priority ${p.priority.toFixed(2)}`}
                  className="cursor-pointer outline-none focus-visible:stroke-[#1b2233]"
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
              style={{ left: `${(tip.x / SIZE) * 100}%`, top: `${(tip.y / SIZE) * 100}%` }}
            >
              <span className="font-medium">{tip.name}</span>
              <span className="ml-2 font-mono text-ink-3">{tip.priority.toFixed(2)}</span>
            </div>
          ) : null}
        </div>
      </div>
      <aside className="flex min-w-0 flex-col gap-4 border-t border-line bg-row p-5 lg:border-t-0 lg:border-l">
        {sel ? (
          <>
            <div>
              <div className="font-display text-[20px] font-semibold leading-tight tracking-[-0.02em]">{sel.name}</div>
              <div className="mt-1 text-[12.5px] text-ink-3">
                {[sel.city, sel.employees ? `${sel.employees.toLocaleString("en-GB")} staff` : null].filter(Boolean).join(", ") || "Location and size unknown"}
              </div>
            </div>
            <dl className="grid grid-cols-3 rounded-xl border border-line bg-white">
              {(
                [
                  ["Fit", String(sel.fit)],
                  ["Timing", sel.timing.toFixed(2)],
                  ["Priority", sel.priority.toFixed(2)],
                ] as const
              ).map(([k, v], i) => (
                <div key={k} className={i ? "border-l border-line px-3 py-2" : "px-3 py-2"}>
                  <dt className="text-[11.5px] text-ink-3">{k}</dt>
                  <dd className="font-mono text-[20px] tracking-[-0.03em] tabular">{v}</dd>
                </div>
              ))}
            </dl>
            {!compact ? (
              <div>
                <h3 className="mb-2 text-[12.5px] font-medium text-ink-3">Fit points</h3>
                <ul className="grid gap-2">
                  {sel.fitParts.map((f) => (
                    <li key={f.label} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 text-[12.5px]">
                      <span className="truncate text-ink-2">{f.label}</span>
                      <span className="font-mono text-ink-3">+{f.points}</span>
                      <span className="meter-fill col-span-2 h-[3px] rounded-full" style={{ width: `${Math.min(100, (f.points / 30) * 100)}%` }} />
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div>
              <h3 className="mb-2 text-[12.5px] font-medium text-ink-3">Signals</h3>
              <ul className="grid gap-3">
                {sel.signals.slice(0, compact ? 2 : 4).map((s) => (
                  <li key={s.label} className="relative border-l border-line pl-3.5">
                    <span aria-hidden className="absolute top-1.5 -left-[4px] size-[7px] rounded-full" style={{ background: SECTORS[sectorOf(s.grp)].color }} />
                    <span className="block text-[12.5px] leading-snug text-ink-2">{s.label}</span>
                    <span className="font-mono text-[11px] text-ink-3">
                      {s.type}, {s.age} days old, weight {s.weight.toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <Link href={`/companies/${encodeURIComponent(sel.id)}`} className={`${btn.primary} mt-auto justify-center`}>
              Open company <ArrowUpRight aria-hidden className="size-4" />
            </Link>
          </>
        ) : (
          <p className="text-[13px] text-ink-3">No companies in this run yet.</p>
        )}
      </aside>
    </div>
  );
}
