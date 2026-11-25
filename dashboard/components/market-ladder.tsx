import { cn } from "cn";
import { LAYERS, SOURCES, type SourceKey } from "@/data/market";
import { fmt } from "@/lib/format";

const MIN = 200;
const MAX = 40_000;
const TICKS = [200, 500, 1_000, 2_000, 5_000, 10_000, 20_000, 40_000];

function pos(v: number) {
  const clamped = Math.min(Math.max(v, MIN), MAX);
  return ((Math.log10(clamped) - Math.log10(MIN)) / (Math.log10(MAX) - Math.log10(MIN))) * 100;
}

const dotClass: Record<SourceKey, string> = {
  slide: "bg-src-slide",
  amplemarket: "bg-src-amp",
  estimate: "bg-src-est",
};

const rangeClass: Record<SourceKey, string> = {
  slide: "bg-src-slide/20",
  amplemarket: "bg-src-amp/20",
  estimate: "bg-src-est/25",
};

export function MarketLadder() {
  return (
    <div className="surface p-5 sm:p-8">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        {SOURCES.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-2">
            <span className={cn("size-3 rounded-full", dotClass[s.key])} aria-hidden />
            <span className="font-semibold">{s.short}</span>
          </span>
        ))}
        <span className="inline-flex items-center gap-2 text-muted-foreground">
          <span className="size-3 rounded-full border-2 border-dashed border-muted-foreground" aria-hidden />
          counts hires, not companies
        </span>
      </div>

      <div className="mt-8 space-y-9">
        {LAYERS.map((layer, li) => (
          <div key={layer.key} className="rise grid gap-3 md:grid-cols-[148px_1fr] md:items-center md:gap-6" style={{ "--i": li } as React.CSSProperties}>
            <div>
              <div className="text-2xl font-display font-semibold tracking-tight">{layer.key.toUpperCase()}</div>
              <div className="text-sm text-muted-foreground">{layer.question}</div>
            </div>

            <div className="relative h-[104px]">
              <div className="absolute inset-x-0 top-1/2 h-px bg-border" />
              {TICKS.map((t) => (
                <div key={t} className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-border" style={{ left: `${pos(t)}%` }} />
              ))}

              {SOURCES.map((s) => {
                const v = layer.values[s.key];
                if (!v) return null;
                const left = pos(v.value);
                const hollow = v.unit === "hires";
                const lane = {
                  slide: "bottom-[calc(50%+14px)]",
                  amplemarket: "top-[calc(50%+14px)]",
                  estimate: "bottom-[calc(50%+40px)]",
                }[s.key];
                return (
                  <div key={s.key}>
                    {v.low !== undefined && v.high !== undefined && (
                      <div
                        className={cn("absolute top-1/2 h-3 -translate-y-1/2 rounded-full", rangeClass[s.key])}
                        style={{ left: `${pos(v.low)}%`, width: `${pos(v.high) - pos(v.low)}%` }}
                      />
                    )}
                    <div
                      className={cn(
                        "absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 ring-card",
                        hollow ? "border-2 border-dashed border-src-slide bg-card" : dotClass[s.key],
                      )}
                      style={{ left: `${left}%` }}
                      title={`${s.label}: ${fmt(v.value)} ${v.unit}`}
                    />
                    <div
                      className={cn("absolute -translate-x-1/2 whitespace-nowrap text-center leading-tight", lane)}
                      style={{ left: `clamp(80px, ${left}%, calc(100% - 80px))` }}
                    >
                      <span className="tabular text-sm font-bold">{fmt(v.value)}</span>
                      {v.low !== undefined && v.high !== undefined && (
                        <span className="tabular ml-1 text-xs text-muted-foreground">
                          ({fmt(v.low)} to {fmt(v.high)})
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid md:grid-cols-[148px_1fr] md:gap-6">
        <div className="hidden md:block" />
        <div className="relative h-5 text-xs text-muted-foreground">
          {TICKS.map((t) => (
            <span key={t} className="tabular absolute -translate-x-1/2" style={{ left: `${pos(t)}%` }}>
              {fmt(t, true)}
            </span>
          ))}
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground md:pl-[172px]">Log scale: each gridline is roughly double the previous one.</p>
    </div>
  );
}
