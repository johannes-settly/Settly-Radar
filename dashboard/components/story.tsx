import { ArrowDown, ArrowRight, ArrowUUpLeft, CheckCircle, CircleDashed, Question, Spinner } from "@phosphor-icons/react/dist/ssr";
import { cn } from "cn";
import { fmt } from "@/lib/format";
import { sysDot } from "@/components/workflow-designs";
import { SYS_NAME } from "@/data/workflow";
import { ARCH, BACKLOG, BUILT, COVERAGE, CUT, CYCLE, EXITS, FLOWS, QUESTIONS, RHYTHM, type BuildState, type CycleStep } from "@/data/story";

const STATE: Record<BuildState, { label: string; icon: typeof CheckCircle; cls: string }> = {
  live: { label: "Live", icon: CheckCircle, cls: "text-brand" },
  building: { label: "In progress", icon: Spinner, cls: "text-warn" },
  next: { label: "Next", icon: CircleDashed, cls: "text-muted-foreground" },
};

export function BuiltSoFar() {
  return (
    <ol className="surface divide-y divide-border">
      {BUILT.map((b, i) => {
        const s = STATE[b.state];
        return (
          <li key={b.title} className="rise grid gap-x-6 gap-y-1 px-5 py-4 sm:grid-cols-[8.5rem_minmax(0,1fr)_9rem] sm:px-6" style={{ "--i": i } as React.CSSProperties}>
            <span className={cn("flex items-center gap-1.5 text-[13px] font-medium", s.cls)}>
              <s.icon aria-hidden weight={b.state === "live" ? "fill" : "regular"} className="size-4 shrink-0" />
              {s.label}
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-medium text-strong">{b.title}</p>
              <p className="mt-0.5 max-w-[70ch] text-[14px] leading-relaxed text-muted-foreground">{b.detail}</p>
            </div>
            {b.when && <span className="tabular text-[13px] text-muted-foreground sm:text-right">{b.when}</span>}
          </li>
        );
      })}
    </ol>
  );
}

export function Coverage() {
  const { sam, tam, parts, before, week } = COVERAGE;
  const max = Math.max(...before.map((b) => b.n));
  return (
    <div className="grid gap-6">
      <div className="surface px-5 py-6 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <p className="text-[15px] text-strong">
            <span className="tabular text-2xl font-semibold">{fmt(sam)}</span> companies we can sell to
          </p>
          <p className="tabular text-[13px] text-muted-foreground">out of {fmt(tam)} on the IND register</p>
        </div>
        <div className="mt-4 flex h-10 overflow-hidden rounded-lg" role="img" aria-label={parts.map((p) => `${p.label}: ${fmt(p.n)}`).join(", ")}>
          {parts.map((p, i) => (
            <div key={p.key} className={cn("grow-x h-full border-r-2 border-card last:border-r-0", p.tone)} style={{ width: `${(p.n / sam) * 100}%`, "--i": i } as React.CSSProperties} />
          ))}
        </div>
        <ul className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
          {parts.map((p) => (
            <li key={p.key} className="flex gap-2.5">
              <span aria-hidden className={cn("mt-1 size-3 shrink-0 rounded-[4px]", p.tone)} />
              <span>
                <span className="block text-[14px] font-medium text-strong">
                  {p.label} <span className="tabular font-normal text-muted-foreground">{fmt(p.n)}</span>
                </span>
                <span className="block text-[13px] leading-snug text-muted-foreground">{p.note}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="surface px-5 py-6 sm:px-6">
          <h3 className="text-[15px] font-medium text-strong">How much of the market is watched</h3>
          <ul className="mt-4 space-y-4">
            {before.map((b, i) => {
              const radar = b.label.startsWith("Radar");
              return (
                <li key={b.label}>
                  <div className="flex items-baseline justify-between gap-4 text-[14px]">
                    <span className={cn("font-medium", radar ? "text-strong" : "text-muted-foreground")}>{b.label}</span>
                    <span className="tabular text-strong">{fmt(b.n)}</span>
                  </div>
                  <div className="mt-1.5 h-2.5 rounded-full bg-muted">
                    <div
                      className={cn("grow-x h-full rounded-full", radar ? (i === before.length - 1 ? "bg-brand/40" : "bg-brand") : "bg-muted-foreground/45")}
                      style={{ width: `${(b.n / max) * 100}%`, "--i": i } as React.CSSProperties}
                    />
                  </div>
                  <p className="mt-1 text-[13px] text-muted-foreground">{b.note}</p>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="surface flex flex-col px-5 py-6 sm:px-6">
          <h3 className="text-[15px] font-medium text-strong">This week, from market to message</h3>
          <ol className="mt-4 flex flex-1 flex-col">
            {week.map((w, i) => (
              <li key={w.label} className="flex flex-col">
                {i > 0 && <ArrowDown aria-hidden className="my-1.5 ml-3 size-4 text-faint" />}
                <div className="flex items-baseline gap-3">
                  <span className="tabular w-14 shrink-0 text-right text-2xl font-semibold text-strong">{fmt(w.n)}</span>
                  <span className="text-[14px] text-muted-foreground">{w.label}</span>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-5 border-t border-border pt-4 text-[13px] leading-relaxed text-muted-foreground">
            Every domain we add is a company Duo starts watching. That is how the signals reach more of the market, not a bigger list to call.
          </p>
        </div>
      </div>
    </div>
  );
}

export function Rhythm() {
  return (
    <div className="grid gap-6">
      <div className="grid gap-4 lg:grid-cols-3">
        {RHYTHM.map((b) => (
          <div key={b.cadence} className="surface px-5 py-5">
            <p className="eyebrow">{b.when}</p>
            <h3 className="mt-1 text-lg font-semibold text-strong">{b.cadence}</h3>
            <ul className="mt-3 space-y-2.5">
              {b.items.map((it) => (
                <li key={it.text} className="flex gap-2.5 text-[14px] leading-snug text-foreground/90">
                  <span aria-hidden title={SYS_NAME[it.sys]} className={cn("mt-1.5 size-2 shrink-0 rounded-full", sysDot[it.sys])} />
                  {it.text}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="surface px-5 py-6 sm:px-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h3 className="text-[15px] font-medium text-strong">Keeping the backlog full</h3>
          <p className="text-[13px] text-muted-foreground">Example week · target {BACKLOG.target} new companies, {BACKLOG.perRep} per rep</p>
        </div>
        <div className="mt-4">
          <div className="flex h-9 overflow-hidden rounded-lg bg-muted" role="img" aria-label={BACKLOG.layers.map((l) => `${l.label}: ${l.n}`).join(", ")}>
            {BACKLOG.layers.map((l, i) => (
              <div
                key={l.label}
                className={cn("grow-x tabular flex h-full items-center justify-center border-r-2 border-card text-[13px] font-semibold last:border-r-0", l.tone, i === 0 ? "text-white dark:text-background" : "text-strong")}
                style={{ width: `${(l.n / BACKLOG.target) * 100}%`, "--i": i } as React.CSSProperties}
              >
                {l.n}
              </div>
            ))}
          </div>
        </div>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          {BACKLOG.layers.map((l, i) => (
            <li key={l.label} className="flex gap-2.5">
              <span aria-hidden className="tabular mt-px text-[13px] font-semibold text-muted-foreground">{i + 1}</span>
              <span>
                <span className="block text-[14px] font-medium text-strong">{l.label}</span>
                <span className="block text-[13px] text-muted-foreground">{l.note}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[13px] leading-relaxed text-muted-foreground">
          Filled in this order. Signals always come first; the top-up only sends best-fit companies without a signal when a rep would otherwise start Monday short.
        </p>
      </div>
    </div>
  );
}

const ring: Record<string, string> = {
  web: "border-l-faint",
  radar: "border-l-brand",
  hubspot: "border-l-src-slide",
  amplemarket: "border-l-src-amp",
};

export function Architecture() {
  return (
    <div className="surface px-5 py-6 sm:px-6">
      <div className="grid gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:items-stretch">
        {ARCH.map((col, ci) => (
          <div key={col.col} className="contents">
            {ci > 0 && (
              <div className="flex items-center justify-center py-1 lg:px-1 lg:py-0">
                <ArrowRight aria-hidden className="hidden size-5 text-faint lg:block" />
                <ArrowDown aria-hidden className="size-5 text-faint lg:hidden" />
                <span className="sr-only">{FLOWS[ci - 1].label}</span>
              </div>
            )}
            <div className={cn("rounded-xl p-3", col.col === "Radar" ? "bg-brand-soft" : "bg-muted/60")}>
              <p className={cn("eyebrow px-1", col.col === "Radar" && "!text-brand-ink")}>{col.col}</p>
              <ul className="mt-2 grid gap-2">
                {col.nodes.map((n) => (
                  <li key={n.key} className={cn("rounded-lg border border-border border-l-[3px] bg-card px-3 py-2.5", ring[n.sys])}>
                    <p className="text-[14px] font-medium text-strong">{n.title}</p>
                    {n.lines.map((l) => (
                      <p key={l} className="text-[13px] leading-snug text-muted-foreground">
                        {l}
                      </p>
                    ))}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>

      <ul className="mt-5 grid gap-2 border-t border-border pt-4 sm:grid-cols-3">
        {FLOWS.map((f, i) => (
          <li key={f.label} className="flex items-start gap-2 text-[13px] leading-snug text-muted-foreground">
            {i === 2 ? <ArrowUUpLeft aria-hidden className="mt-px size-4 shrink-0 text-src-amp" /> : <ArrowRight aria-hidden className="mt-px size-4 shrink-0 text-faint" />}
            <span>
              <span className="font-medium text-strong">
                {f.from} → {f.to}
              </span>{" "}
              {f.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const tone: Record<CycleStep["tone"], { dot: string; text: string }> = {
  brand: { dot: "bg-brand", text: "text-brand" },
  amp: { dot: "bg-src-amp", text: "text-src-amp" },
  warn: { dot: "bg-warn", text: "text-warn" },
  slide: { dot: "bg-src-slide", text: "text-src-slide" },
  faint: { dot: "bg-faint", text: "text-muted-foreground" },
};

export function Cooldown() {
  return (
    <div className="grid gap-6">
      <div className="surface px-5 py-6 sm:px-6">
        <ol className="grid gap-4 md:grid-cols-5 md:gap-0">
          {CYCLE.map((s, i) => (
            <li key={s.title} className="relative flex gap-3 md:flex-col md:gap-0 md:pr-4">
              <div className="flex flex-col items-center md:flex-row">
                <span aria-hidden className={cn("size-3 shrink-0 rounded-full ring-4 ring-card", tone[s.tone].dot)} />
                {i < CYCLE.length - 1 && <span aria-hidden className="mt-2 w-px flex-1 bg-foreground/20 md:mt-0 md:ml-2 md:h-px md:w-auto" />}
              </div>
              <div className="pb-1 md:mt-3">
                <p className="text-[15px] font-medium text-strong">{s.title}</p>
                <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{s.detail}</p>
                {s.days && <p className={cn("tabular mt-1 text-[13px] font-medium", tone[s.tone].text)}>{s.days}</p>}
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-5 flex items-center gap-2 border-t border-border pt-4 text-[13px] text-muted-foreground">
          <ArrowUUpLeft aria-hidden className="size-4 shrink-0 text-brand" />
          The Sunday run checks every cooldown date in Supabase. When one has passed, the company is back in the pool, max 3 attempts a year.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {EXITS.map((e) => (
          <div key={e.title} className="rounded-xl border border-dashed border-border px-4 py-3.5">
            <p className="flex items-center gap-2 text-[14px] font-medium text-strong">
              <span aria-hidden className={cn("size-2 rounded-full", tone[e.tone].dot)} />
              {e.title}
            </p>
            <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{e.detail}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="text-lg font-semibold text-strong">One cut: the first reply</h3>
          <dl className="mt-3 divide-y divide-border border-y border-border">
            {CUT.map((c) => (
              <div key={c.stage} className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
                <dt className="text-[14px] text-muted-foreground">{c.stage}</dt>
                <dd>
                  <p className="text-[14px] font-medium text-strong">{c.home}</p>
                  <p className="text-[13px] leading-snug text-muted-foreground">{c.why}</p>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">
            Amplemarket can call us when a lead is contacted and when it replies; it has no “sequence ended” event. So Radar sets the cooldown from the
            contacted date, and a reply cancels it.
          </p>
        </div>
        <div className="rounded-xl bg-warn-soft px-5 py-4">
          <h3 className="flex items-center gap-2 text-lg font-semibold text-strong">
            <Question aria-hidden className="size-5 text-warn" />
            To decide with sales
          </h3>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-[14px] leading-snug text-foreground/90 marker:text-warn">
            {QUESTIONS.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
