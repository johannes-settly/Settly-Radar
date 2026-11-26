import { ArrowRight, ArrowUpRight, CaretDown } from "@phosphor-icons/react/dist/ssr";
import { cn } from "cn";
import {
  CADENCES,
  DETECTOR_LABEL,
  EVIDENCE_LABEL,
  FEEDS,
  NOT_TRACKED,
  SIGNAL_NAMES,
  STAGES,
  type Cadence,
  type Evidence,
  type Feed,
} from "@/data/feeds";

const feedDot: Record<Feed["kind"], string> = {
  official: "bg-src-est",
  commercial: "bg-src-amp",
  internal: "bg-src-slide",
  web: "bg-faint",
};

const evidenceTone: Record<Evidence, string> = {
  measured: "text-brand",
  docs: "text-muted-foreground",
  assumption: "text-warn",
  open: "text-warn",
  blocked: "text-destructive",
};

const cadenceIndex = (c: Cadence) => CADENCES.findIndex((x) => x.key === c);
const pos = (c: Cadence) => `${10 + cadenceIndex(c) * 20}%`;

function Flow() {
  return (
    <div className="surface overflow-hidden">
      <ol className="grid lg:grid-cols-4">
        {STAGES.map((s, i) => {
          const feeds = FEEDS.filter((f) => f.stage === s.key);
          return (
            <li key={s.key} className={cn("relative flex flex-col p-6", i > 0 && "border-t border-border lg:border-t-0 lg:border-l")}>
              {i > 0 && (
                <span
                  aria-hidden
                  className="absolute -top-3.5 left-6 grid size-7 place-items-center rounded-full border border-border bg-card text-muted-foreground lg:top-6 lg:-left-3.5"
                >
                  <ArrowRight size={13} weight="bold" className="hidden lg:block" />
                  <CaretDown size={13} weight="bold" className="lg:hidden" />
                </span>
              )}
              <span className="w-fit rounded-md bg-shell px-2 py-0.5 text-xs font-medium text-muted-foreground">Checked {s.check}</span>
              <h3 className="mt-3 text-lg font-semibold leading-tight">{s.label}</h3>
              <p className="mt-1 text-[15px] font-medium text-strong">{s.question}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.rule}</p>

              <ul className="mt-4 flex flex-1 flex-col gap-1.5">
                {feeds.length === 0 ? (
                  <li className="text-sm text-muted-foreground">No new data. Filters the ranked list.</li>
                ) : (
                  feeds.map((f) => (
                    <li key={f.id}>
                      <a
                        href={`#feed-${f.id}`}
                        className={cn(
                          "inline-flex items-center gap-2 text-sm leading-snug underline-offset-4 transition-colors duration-150 hover:text-strong hover:underline",
                          f.evidence === "blocked" && "text-faint line-through",
                        )}
                      >
                        <span className={cn("size-2 shrink-0 rounded-full", feedDot[f.kind])} aria-hidden />
                        {f.name}
                      </a>
                    </li>
                  ))
                )}
              </ul>

              <p className="tabular mt-5 border-t border-border pt-4 font-display text-[19px] font-semibold leading-tight tracking-tight text-strong">
                {s.result}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function CadencePlot({ updates, check, label }: { updates: Cadence; check: Cadence | null; label: string }) {
  const lo = check === null ? cadenceIndex(updates) : Math.min(cadenceIndex(updates), cadenceIndex(check));
  const hi = check === null ? cadenceIndex(updates) : Math.max(cadenceIndex(updates), cadenceIndex(check));
  return (
    <div className="relative h-6" role="img" aria-label={label}>
      <div aria-hidden className="absolute inset-x-[10%] top-1/2 h-px -translate-y-1/2 bg-border" />
      {CADENCES.map((c) => (
        <span key={c.key} aria-hidden className="absolute top-1/2 size-1 -translate-1/2 rounded-full bg-border" style={{ left: pos(c.key) }} />
      ))}
      {hi > lo && (
        <span
          aria-hidden
          className="absolute top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-brand/35"
          style={{ left: `${10 + lo * 20}%`, width: `${(hi - lo) * 20}%` }}
        />
      )}
      <span
        aria-hidden
        className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full border-2 border-muted-foreground bg-card"
        style={{ left: pos(updates) }}
      />
      {check && (
        <span aria-hidden className="absolute top-1/2 size-2 -translate-1/2 rounded-full bg-brand" style={{ left: pos(check) }} />
      )}
    </div>
  );
}

function PlotLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
      <span className="inline-flex items-center gap-2">
        <span className="size-3.5 rounded-full border-2 border-muted-foreground bg-card" aria-hidden />
        Source updates
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="grid size-3.5 place-items-center" aria-hidden>
          <span className="size-2 rounded-full bg-brand" />
        </span>
        We check
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="h-0.5 w-5 rounded-full bg-brand/35" aria-hidden />
        Gap between the two
      </span>
      <span className="ml-auto flex flex-wrap gap-x-5 gap-y-2">
        {(
          [
            ["official", "Official"],
            ["commercial", "Commercial"],
            ["internal", "Settly"],
            ["web", "Public web"],
          ] as const
        ).map(([k, l]) => (
          <span key={k} className="inline-flex items-center gap-2">
            <span className={cn("size-2.5 rounded-full", feedDot[k])} aria-hidden />
            {l}
          </span>
        ))}
      </span>
    </div>
  );
}

function FeedTable() {
  return (
    <div className="surface overflow-x-auto">
      <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
        <thead>
          <tr className="bg-shell align-bottom">
            <th className="w-[230px] px-5 py-3 font-medium text-muted-foreground">Source</th>
            <th className="px-5 py-3 font-medium text-muted-foreground">What it adds or filters</th>
            <th className="w-[170px] px-5 py-3 font-medium text-muted-foreground">Signals</th>
            <th className="w-[230px] px-3 py-3 font-medium text-muted-foreground">
              <span className="sr-only">How often it updates and how often we check</span>
              <span aria-hidden className="relative block h-4">
                {CADENCES.map((c) => (
                  <span key={c.key} className="absolute -translate-x-1/2 text-xs" style={{ left: pos(c.key) }}>
                    {c.short}
                  </span>
                ))}
              </span>
            </th>
            <th className="w-[210px] px-5 py-3 font-medium text-muted-foreground">Evidence</th>
          </tr>
        </thead>
        {STAGES.filter((s) => s.key !== "som").map((s) => (
          <tbody key={s.key}>
            <tr className="border-t border-border">
              <th colSpan={5} scope="colgroup" className="px-5 pt-5 pb-2 text-left">
                <span className="font-display text-[15px] font-semibold text-strong">{s.label}</span>
                <span className="ml-2 text-muted-foreground">{s.question}</span>
              </th>
            </tr>
            {FEEDS.filter((f) => f.stage === s.key).map((f) => (
              <tr
                key={f.id}
                id={`feed-${f.id}`}
                className="scroll-mt-24 align-top transition-colors duration-150 target:bg-brand-soft hover:bg-shell/60"
              >
                <th scope="row" className="px-5 py-3.5 font-normal">
                  <span className="flex gap-2">
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", feedDot[f.kind])} aria-hidden />
                    <span>
                      {f.url ? (
                        <a
                          href={f.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-strong underline decoration-foreground/25 underline-offset-4 transition-colors duration-150 hover:decoration-foreground"
                        >
                          {f.name}
                          <ArrowUpRight size={12} weight="bold" aria-hidden className="ml-1 inline align-[-1px]" />
                        </a>
                      ) : (
                        <span className="font-medium text-strong">{f.name}</span>
                      )}
                      <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{f.owner}</span>
                    </span>
                  </span>
                </th>
                <td className="px-5 py-3.5 leading-relaxed">{f.role}</td>
                <td className="px-5 py-3.5">
                  {f.signals.length > 0 && (
                    <ul className="flex flex-wrap gap-1">
                      {f.signals.map((id) => (
                        <li key={id}>
                          <span
                            title={SIGNAL_NAMES[id]}
                            className="tabular inline-block cursor-help rounded-md bg-shell px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground"
                          >
                            {id}
                            <span className="sr-only">: {SIGNAL_NAMES[id]}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <span className={cn("block text-[13px] text-muted-foreground", f.signals.length > 0 && "mt-1.5")}>
                    {DETECTOR_LABEL[f.detector]}
                  </span>
                </td>
                <td className="px-3 py-3.5">
                  <CadencePlot
                    updates={f.updates}
                    check={f.check}
                    label={`Source updates ${f.updates}; ${f.check ? `we check ${f.check}` : "not crawled"}`}
                  />
                  <span className="mt-1 block text-center text-[12px] leading-snug text-muted-foreground">
                    {f.updatesNote}
                    {f.check === null && " · not crawled"}
                  </span>
                </td>
                <td className="px-5 py-3.5">
                  <span className={cn("font-medium", evidenceTone[f.evidence])}>{EVIDENCE_LABEL[f.evidence]}</span>
                  <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{f.evidenceNote}</span>
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

export function SourceMap() {
  return (
    <>
      <Flow />
      <div className="mt-10">
        <PlotLegend />
        <div className="mt-4">
          <FeedTable />
        </div>
        <p className="mt-4 max-w-[80ch] text-sm leading-relaxed text-muted-foreground">
          Not tracked:{" "}
          {NOT_TRACKED.map((n, i) => (
            <span key={n.id}>
              {i > 0 && ", "}
              <span className="font-mono text-[12px] text-foreground">{n.id}</span> {SIGNAL_NAMES[n.id].toLowerCase()} ({n.why})
            </span>
          ))}
          . S21 and S22 weight the score rather than flag a company. Hover a signal code for its name.
        </p>
      </div>
    </>
  );
}
