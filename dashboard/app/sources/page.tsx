import type { Metadata } from "next";
import { DataSources } from "@/components/data-sources";
import { Shell } from "@/components/shell";

export const metadata: Metadata = { title: "Radar · Data sources" };

export default function Page() {
  return (
    <Shell active="sources">
      <DataSources />
    </Shell>
  );
}
