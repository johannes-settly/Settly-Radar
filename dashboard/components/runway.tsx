"use client";

import { useState } from "react";
import { cn } from "cn";
import { RUNWAY_ROWS, WEEKLY_RATES } from "@/data/market";
import { fmt } from "@/lib/format";

const CAP = 104;
const barClass = { slide: "bg-src-slide", amplemarket: "bg-src-amp", estimate: "bg-src-est" } as const;

export function Runway() {
  const [rateKey, setRateKey] = useState<(typeof WEEKLY_RATES)[number]["key"]>("added");
  const rate = WEEKLY_RATES.find((r) => r.key === rateKey)!;

  return (
    <div className="surface p-5 sm:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div role="radiogroup" aria-label="Weekly pace" className="inline-flex w-fit rounded-full bg-muted p-1">
          {WEEKLY_RATES.map((r) => (
            <button
              key={r.key}
              role="radio"
              aria-checked={r.key === rateKey}
              onClick={() => setRateKey(r.key)}
              className={cn(
                "rounded-full px-4 py-1.5 text-sm font-semibold transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97]",
                r.key === rateKey ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{rate.note}</p>
      </div>

      <div className="relative mt-8">
        <div className="pointer-events-none absolute inset-y-0 left-0 right-0 hidden sm:left-[240px] sm:block">
          {[26, 52].map((w) => (
            <div key={w} className="absolute inset-y-0 border-l border-dashed border-foreground/25" style={{ left: `${(w / CAP) * 100}%` }}>
              <span className="absolute -top-6 -translate-x-1/2 whitespace-nowrap text-xs font-semibold text-muted-foreground">
                {w === 26 ? "H1 (26 wks)" : "1 year"}
              </span>
            </div>
          ))}
        </div>

        <ul className="space-y-3">
          {RUNWAY_ROWS.map((row, i) => {
            const weeks = row.count / rate.perWeek;
            const width = Math.min(weeks / CAP, 1) * 100;
            return (
              <li key={row.id} className="grid gap-1 sm:grid-cols-[240px_1fr] sm:items-center">
                <div className="text-sm leading-tight">
                  <span className="font-semibold">{row.label}</span>
                  <span className="tabular block text-xs text-muted-foreground">{fmt(row.count)} companies</span>
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative h-7 flex-1">
                    <div
                      key={rateKey}
                      className={cn("grow-x absolute inset-y-0 left-0 rounded-md", barClass[row.source])}
                      style={{ width: `${Math.max(width, 0.8)}%`, "--i": i } as React.CSSProperties}
                    />
                  </div>
                  <span className={cn("tabular w-20 shrink-0 text-right text-sm font-bold", weeks < 26 && "text-warn")}>
                    {weeks >= CAP ? `${CAP}+ wks` : `${weeks < 10 ? weeks.toFixed(1) : Math.round(weeks)} wks`}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
