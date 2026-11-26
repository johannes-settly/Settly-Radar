import { ArrowUpRight, CheckCircle, Info } from "@phosphor-icons/react/dist/ssr";
import { cn } from "cn";
import { Section } from "@/components/section";
import { SourceMap } from "@/components/source-map";
import { LAYERS, SOURCES, type SourceKey } from "@/data/market";
import { AMP_PROVENANCE, AMP_STATS, DATASETS, HEAD_TO_HEAD, KIND_LABEL, type Kind } from "@/data/sources";

const kindDot: Record<Kind, string> = {
  official: "bg-src-est",
  commercial: "bg-src-amp",
  internal: "bg-src-slide",
};

const srcText: Record<SourceKey, string> = {
  slide: "text-src-slide",
  amplemarket: "text-src-amp",
  estimate: "text-src-est",
};

function KindLegend() {
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
      {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
        <span key={k} className="inline-flex items-center gap-2">
          <span className={cn("size-2.5 rounded-full", kindDot[k])} aria-hidden />
          {KIND_LABEL[k]}
        </span>
      ))}
    </div>
  );
}

function Lineage() {
  return (
    <div className="surface overflow-x-auto">
      <table className="w-full min-w-[820px] border-collapse text-left text-sm">
        <thead>
          <tr className="bg-shell">
            <th className="w-24 px-5 py-3" />
            {SOURCES.map((s) => (
              <th key={s.key} className={cn("px-5 py-3 font-display text-[15px] font-semibold", srcText[s.key])}>
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {LAYERS.map((layer) => (
            <tr key={layer.key} className="border-t border-border align-top">
              <th scope="row" className="px-5 py-5 font-display text-lg font-semibold text-strong">
                {layer.key.toUpperCase()}
              </th>
              {SOURCES.map((s) => {
                const used = DATASETS.filter((d) => d.usedBy[s.key]?.includes(layer.key));
                return (
                  <td key={s.key} className="px-5 py-5">
                    <ul className="flex flex-wrap gap-1.5">
                      {used.map((d) => (
                        <li key={d.id}>
                          <a
                            href={`#ds-${d.id}`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[13px] leading-tight transition-colors duration-150 hover:border-foreground/25"
                          >
                            <span className={cn("size-2 shrink-0 rounded-full", kindDot[d.kind])} aria-hidden />
                            {d.name}
                          </a>
                        </li>
                      ))}
                    </ul>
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

function HeadToHead() {
  return (
    <div className="surface overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-left text-sm">
        <thead>
          <tr className="bg-shell">
            <th className="w-48 px-5 py-3 eyebrow">Attribute</th>
            <th className="px-5 py-3 font-display text-[15px] font-semibold text-src-est">Official NL sources</th>
            <th className="px-5 py-3 font-display text-[15px] font-semibold text-src-amp">Amplemarket</th>
          </tr>
        </thead>
        <tbody>
          {HEAD_TO_HEAD.map((r) => (
            <tr key={r.attr} className="border-t border-border align-top">
              <th scope="row" className="px-5 py-4 font-medium text-strong">
                {r.attr}
              </th>
              {(["official", "amp"] as const).map((side) => (
                <td key={side} className={cn("px-5 py-4 leading-relaxed", r.edge === side ? "text-strong" : "text-muted-foreground")}>
                  <span className="flex gap-2">
                    {r.edge === side ? (
                      <CheckCircle size={18} weight="fill" className={cn("mt-px shrink-0", side === "official" ? "text-src-est" : "text-src-amp")} aria-label="Stronger" />
                    ) : (
                      <span className="w-[18px] shrink-0" aria-hidden />
                    )}
                    {side === "official" ? r.official : r.amp}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AmpInside() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.7fr]">
      <div className="surface flex flex-col justify-between p-6 sm:p-8">
        <div>
          <p className="eyebrow">Amplemarket&apos;s own claims</p>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-6">
            {AMP_STATS.map((s) => (
              <div key={s.label}>
                <dt className="sr-only">{s.label}</dt>
                <dd className="tabular font-display text-[34px] font-semibold leading-none tracking-tight text-strong">{s.value}</dd>
                <dd className="mt-1.5 text-sm text-muted-foreground">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p className="mt-8 flex gap-2 rounded-xl bg-warn-soft p-4 text-sm leading-relaxed text-foreground">
          <Info size={18} weight="bold" className="mt-0.5 shrink-0 text-warn" aria-hidden />
          No data vendor is named in the privacy policy, GDPR page, data-broker notice or API docs. A subprocessor list may exist in their GDPR pack; ask for it during the trial.
        </p>
      </div>

      <ul className="surface divide-y divide-border">
        {AMP_PROVENANCE.map((p) => (
          <li key={p.area} className="grid gap-2 p-5 sm:grid-cols-[150px_1fr] sm:gap-6">
            <div>
              <p className="font-display font-semibold text-strong">{p.area}</p>
              <span className="eyebrow mt-1 inline-block">{p.confidence}</span>
            </div>
            <div className="text-[15px] leading-relaxed">
              {p.what}
              <span className="mt-1 block text-sm text-muted-foreground">Vendor: {p.vendor}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Catalogue() {
  return (
    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {DATASETS.map((d) => (
        <li key={d.id} id={`ds-${d.id}`} className="surface flex scroll-mt-24 flex-col p-5">
          <div className="flex items-center gap-2">
            <span className={cn("size-2.5 rounded-full", kindDot[d.kind])} aria-hidden />
            <span className="eyebrow">{KIND_LABEL[d.kind]}</span>
          </div>
          <h3 className="mt-3 text-lg font-semibold leading-snug">{d.name}</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">{d.owner}</p>
          <p className="mt-3 flex-1 text-[15px] leading-relaxed">{d.note}</p>
          <dl className="mt-4 space-y-1 border-t border-border pt-3 text-sm">
            <div className="flex gap-2">
              <dt className="w-20 shrink-0 text-muted-foreground">Unit</dt>
              <dd>{d.unit}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-20 shrink-0 text-muted-foreground">Freshness</dt>
              <dd>{d.freshness}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-20 shrink-0 text-muted-foreground">Used by</dt>
              <dd className="flex flex-wrap gap-x-3">
                {SOURCES.filter((s) => d.usedBy[s.key]).map((s) => (
                  <span key={s.key} className={cn("font-medium", srcText[s.key])}>
                    {s.short} · {d.usedBy[s.key]!.map((l) => l.toUpperCase()).join(", ")}
                  </span>
                ))}
              </dd>
            </div>
          </dl>
          {d.url && (
            <a
              href={d.url}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex w-fit items-center gap-1 text-sm font-medium text-brand underline-offset-4 hover:underline"
            >
              Open source <ArrowUpRight size={14} weight="bold" aria-hidden />
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

export function DataSources() {
  return (
    <>
      <Section
        eyebrow="01 · Lineage"
        title="Which data feeds each number"
        lede="Every TAM, SAM and SOM figure traced back to the dataset behind it. Click a dataset to jump to its details."
      >
        <KindLegend />
        <div className="mt-5">
          <Lineage />
        </div>
      </Section>

      <Section
        eyebrow="02 · Head to head"
        title="Official registers vs Amplemarket"
        lede="Official sources see the ICP signal (sponsoring internationals) but no timing. Amplemarket sees timing but not the ICP signal. The tick marks the stronger side."
      >
        <HeadToHead />
      </Section>

      <Section
        eyebrow="03 · Amplemarket"
        title="What Amplemarket's data is built on"
        lede="From Amplemarket's GDPR page, data-broker notice, API docs and product pages (checked 25 Nov 2026). 'Stated' means Amplemarket says it; 'third-party' means an outside source does."
      >
        <AmpInside />
      </Section>

      <Section
        eyebrow="04 · Catalogue"
        title="Every source and signal"
        lede="Read left to right: each step narrows the one before. Sizing needs a yearly look, the list a monthly one, timing a weekly or daily one. The table shows how often each source changes against how often we check it."
      >
        <SourceMap />
        <h3 className="mt-16 text-xl font-semibold">Datasets behind the market size</h3>
        <p className="mt-1.5 max-w-[68ch] text-[15px] leading-relaxed text-muted-foreground">Owner, unit, freshness and which number relies on it.</p>
        <div className="mt-6">
          <Catalogue />
        </div>
      </Section>
    </>
  );
}
