import type { Metadata } from "next";
import { RadarList } from "@/components/radar-list";
import { Shell } from "@/components/shell";

export const metadata: Metadata = { title: "Radar · This week" };

const HERO = {
  eyebrow: "Monday list · prototype",
  title: "Who to call this week, and why now.",
  aside: "Rules v1, after the backtest.",
  lede: "The weekly flow on real data: the IND list, Amplemarket job ads and new Dutch bases announced by NFIA, scored on fit and timing, plus HubSpot deals that are due for a new attempt.",
};

export default function Page() {
  return (
    <Shell active="radar" hero={HERO}>
      <RadarList />
    </Shell>
  );
}
