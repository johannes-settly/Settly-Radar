import type { Metadata } from "next";
import { Section } from "@/components/section";
import { Shell } from "@/components/shell";
import { Architecture, BuiltSoFar, Cooldown, Coverage, Rhythm } from "@/components/story";
import { SignalSplit, SystemLegend } from "@/components/workflow-designs";
import { SNAPSHOT } from "@/data/story";

export const metadata: Metadata = { title: "Radar · How it works" };

const HERO = {
  eyebrow: `How it works · ${SNAPSHOT}`,
  title: "Amplemarket spots the moment. Radar decides who it watches.",
  aside: "And keeps every rep’s week full.",
  lede: "Radar defines Settly’s market from public data and our own deals, adds the signals only we can see, and hands each company to a Duo agent. Duo finds the HR contact and drafts; the rep sends.",
};

export default function Page() {
  return (
    <Shell active="how" hero={HERO}>
      <SystemLegend />

      <Section title="What’s built so far" lede="Live means it runs on real data today. Everything else is the next few weeks.">
        <BuiltSoFar />
      </Section>

      <Section
        title="How much of the market the signals can reach"
        lede="A signal only fires for a company Amplemarket is watching. Radar decides which companies those are, so the bigger and cleaner that list, the more of the market we catch at the right moment."
      >
        <Coverage />
      </Section>

      <Section
        title="Which signals come from Amplemarket, and which we add"
        lede="Amplemarket sees every company the same way. Radar adds the signals behind our recent wins."
      >
        <SignalSplit />
      </Section>

      <Section title="The rhythm that keeps the backlog full" lede="Daily signals from Duo, one Radar run every Sunday, and a monthly refresh of the market itself.">
        <Rhythm />
      </Section>

      <Section
        title="How it fits together"
        lede="A rough sketch of the target set-up. Today the Radar part runs on a laptop with CSV files; the shape stays the same when it moves to Vercel and Supabase."
      >
        <Architecture />
      </Section>

      <Section
        title="Cooldown: when a company may come back"
        lede="Nobody gets two sequences at once, and a company that didn’t reply rests before it’s tried again with a new reason."
      >
        <Cooldown />
      </Section>

      <p className="mt-10 max-w-[80ch] text-sm leading-relaxed text-muted-foreground">
        Numbers from the IND register of 3 Nov 2026, the base list of 1 Dec and the Monday list for the week of 30 Nov. Company-level data only; Duo finds and
        holds the contacts. The backlog bar is an example, not this week’s result.
      </p>
    </Shell>
  );
}
