import type { Metadata } from "next";
import { Section } from "@/components/section";
import { Shell } from "@/components/shell";
import { RunsOn, SignalSplit, SystemLegend, WeeklyLoop } from "@/components/workflow-designs";

export const metadata: Metadata = { title: "Radar · Workflow" };

const HERO = {
  eyebrow: "Workflow · version 2",
  title: "One run every Sunday fills every rep’s week.",
  aside: "6 steps, no manual list.",
  lede: "Radar checks every signal on Sunday night, sends each company to the right Duo agent, tops up to the weekly target and learns from what booked meetings. Reps open Duo on Monday and send.",
};

export default function Page() {
  return (
    <Shell active="workflow" hero={HERO}>
      <SystemLegend />

      <Section
        title="The weekly loop"
        lede="Times are a proposal. Each step only runs when the one before it finished, so a failed pull never sends a half-built list."
      >
        <WeeklyLoop />
      </Section>

      <Section
        title="Which signals come from Amplemarket, and which from Radar"
        lede="Amplemarket is good at spotting a moment, but sees every company the same way. Radar tells it which companies to watch and adds the signals behind our recent wins."
      >
        <SignalSplit />
      </Section>

      <Section
        title="What it takes to run without us"
        lede="Today the same steps run by hand from /radar. Moving them to Vercel changes where they run, not what they do."
      >
        <RunsOn />
      </Section>

      <p className="mt-10 max-w-[80ch] text-sm leading-relaxed text-muted-foreground">
        The target of 30 new companies a week comes from the pipeline math (200 prospected, 30 added, 3 meetings). Built only on company-level data;
        Duo finds and holds the contacts. HubSpot stays the record for anyone who replies.
      </p>
    </Shell>
  );
}
