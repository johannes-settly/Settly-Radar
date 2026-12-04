"use client";

import { useState } from "react";
import type { CalendarDay } from "@/lib/queries";
import { date, num } from "@/lib/format";
import { cn } from "@/lib/utils";

const FILTERS = [
  ["all", "All"],
  ["sponsor", "Sponsor"],
  ["hiring", "Hiring"],
  ["duo", "Duo"],
  ["reengage", "Re-engage"],
] as const;
type Filter = (typeof FILTERS)[number][0];

const LEVELS = ["#eef0f5", "#c9ecd8", "#8fd3ae", "#3fae7d", "#0f7a54"];
const level = (n: number) => (n === 0 ? 0 : n < 3 ? 1 : n < 10 ? 2 : n < 50 ? 3 : 4);
const count = (d: CalendarDay, f: Filter) => (f === "all" ? d.sponsor + d.hiring + d.duo + d.reengage : d[f]);
const DAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];

export function SignalCalendar({ days, footer }: { days: CalendarDay[]; footer?: React.ReactNode }) {
  const [filter, setFilter] = useState<Filter>("all");
  const weeks = Math.ceil(days.length / 7);
  const total = days.reduce((s, d) => s + count(d, filter), 0);
  const busiest = days.reduce<CalendarDay | null>((b, d) => (count(d, filter) > (b ? count(b, filter) : 0) ? d : b), null);

  return (
    <section className="card min-w-0 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">
            Signals detected <span className="ml-1 font-sans text-[13px] font-normal text-ink-3">Last {weeks} weeks</span>
          </h2>
          <div className="mt-1 font-display text-[34px] font-medium leading-none tracking-[-0.03em] tabular">{num(total)}</div>
        </div>
        <div role="group" aria-label="Signal type" className="inline-flex gap-0.5 rounded-[9px] bg-row p-[3px]">
          {FILTERS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={filter === k}
              onClick={() => setFilter(k)}
              className={cn(
                "press rounded-[7px] px-2.5 py-1 font-display text-[12.5px] font-medium",
                filter === k ? "bg-white text-ink shadow-[0_1px_2px_rgb(38_45_64/.08)]" : "text-ink-3 hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 overflow-x-auto">
        <div className="grid min-w-[560px] gap-[4px]" style={{ gridTemplateColumns: `30px repeat(${weeks}, minmax(0, 1fr))` }}>
          <span />
          {Array.from({ length: weeks }, (_, w) => {
            const d = days[w * 7];
            const show = w === 0 || Number(d.date.slice(8, 10)) <= 7;
            return (
              <span key={w} className="font-mono text-[10.5px] text-ink-3">
                {show ? date(d.date, false).split(" ")[1] : ""}
              </span>
            );
          })}
          {DAY_LABELS.map((label, day) => (
            <Row key={day} label={label}>
              {Array.from({ length: weeks }, (_, w) => {
                const d = days[w * 7 + day];
                if (!d) return <span key={w} />;
                const n = count(d, filter);
                return <span key={w} title={`${date(d.date)}: ${n} signals`} className="aspect-square rounded-[3px]" style={{ background: LEVELS[level(n)] }} />;
              })}
            </Row>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-1 text-[12px] text-ink-3">
        Fewer
        {LEVELS.map((c) => (
          <span key={c} aria-hidden className="size-[11px] rounded-[3px]" style={{ background: c }} />
        ))}
        More
        <span className="ml-auto">Busiest day: {busiest ? `${date(busiest.date)} (${num(count(busiest, filter))})` : "none yet"}</span>
      </div>
      {footer ? <div className="mt-5 border-t border-line pt-4">{footer}</div> : null}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <span className="self-center font-mono text-[10.5px] text-ink-3">{label}</span>
      {children}
    </>
  );
}
