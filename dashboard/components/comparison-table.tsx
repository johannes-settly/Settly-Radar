import { cn } from "cn";
import { LAYERS, SOURCES } from "@/data/market";
import { fmt } from "@/lib/format";

const headClass = { slide: "text-src-slide", amplemarket: "text-src-amp", estimate: "text-brand-ink" } as const;

export function ComparisonTable() {
  return (
    <div className="overflow-x-auto surface">
      <table className="w-full min-w-[760px] border-collapse text-left text-sm">
        <thead>
          <tr className="bg-muted/60">
            <th className="w-24 px-5 py-3 font-semibold text-muted-foreground" />
            {SOURCES.map((s) => (
              <th key={s.key} className={cn("px-5 py-3 font-display font-semibold", headClass[s.key])}>
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {LAYERS.map((layer) => (
            <tr key={layer.key} className="border-t border-border align-top">
              <th scope="row" className="px-5 py-5 text-lg font-display font-semibold">
                {layer.key.toUpperCase()}
              </th>
              {SOURCES.map((s) => {
                const v = layer.values[s.key];
                return (
                  <td key={s.key} className="px-5 py-5">
                    {v ? (
                      <>
                        <div className="tabular text-xl font-display font-semibold">
                          {fmt(v.value)}
                          <span className="ml-1 text-sm font-semibold text-muted-foreground">{v.unit}</span>
                        </div>
                        {v.low !== undefined && v.high !== undefined && (
                          <div className="tabular text-xs font-semibold text-muted-foreground">
                            range {fmt(v.low)} to {fmt(v.high)}
                          </div>
                        )}
                        <p className="mt-2 max-w-[34ch] leading-relaxed text-foreground/80">{v.definition}</p>
                      </>
                    ) : (
                      <span className="text-muted-foreground">Not available</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
