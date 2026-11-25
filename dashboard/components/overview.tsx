import { AmpFunnel } from "@/components/amp-funnel";
import { ComparisonTable } from "@/components/comparison-table";
import { MarketLadder } from "@/components/market-ladder";
import { Runway } from "@/components/runway";
import { Section } from "@/components/section";
import { BOTTOM_LINE, OPEN_QUESTIONS } from "@/data/market";

export function Overview() {
  return (
    <>
      <section className="rise relative overflow-hidden rounded-3xl border border-brand/15 bg-brand-soft p-6 sm:p-8">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_70%_at_100%_0%,#34d39929,transparent_70%)]" />
        <p className="eyebrow relative !text-brand-ink">Bottom line</p>
        <ul className="relative mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
          {BOTTOM_LINE.map((b) => (
            <li key={b.head} className="leading-snug">
              <span className="block font-display text-lg font-semibold tracking-tight text-strong">{b.head}</span>
              <span className="mt-1 block text-[15px] leading-relaxed text-muted-foreground">{b.body}</span>
            </li>
          ))}
        </ul>
      </section>

      <Section
        eyebrow="01 · Market size"
        title="Three sources, one scale"
        lede="Where each source puts TAM, SAM and SOM. Ranges show the uncertainty in the independent estimate."
      >
        <MarketLadder />
      </Section>

      <Section
        eyebrow="02 · Definitions"
        title="What each number actually counts"
        lede="The same label means something different in each source. Agreeing on one definition per layer comes before agreeing on a number."
      >
        <ComparisonTable />
      </Section>

      <Section
        eyebrow="03 · Runway"
        title="How long does each market last?"
        lede="Weeks until every company in the segment has been contacted once, at today's targets. Anything under 26 weeks runs out before the end of H1."
      >
        <Runway />
      </Section>

      <Section
        eyebrow="04 · Amplemarket"
        title="Inside Amplemarket"
        lede="Exact totals from Amplemarket's company search, 25 Nov 2026. Each step adds one filter."
      >
        <AmpFunnel />
      </Section>

      <Section eyebrow="05 · Next" title="Open questions for Marieke, Paul and Mahshad">
        <ol className="grid gap-3 md:grid-cols-2">
          {OPEN_QUESTIONS.map((q, i) => (
            <li key={q} className="surface flex gap-4 p-5 text-[15px] leading-relaxed">
              <span className="tabular flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft font-mono text-xs font-medium text-brand-ink">
                {String(i + 1).padStart(2, "0")}
              </span>
              {q}
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}
