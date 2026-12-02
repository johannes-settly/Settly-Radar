import type { Metadata } from "next";
import { CompanyTable } from "@/components/company-table";
import { Shell } from "@/components/shell";

export const metadata: Metadata = { title: "Radar · Companies" };

const HERO = {
  eyebrow: "TAM list · version 0",
  title: "Every company on the list.",
  aside: "One source so far.",
  lede: "The named companies behind the TAM number. Today that is the IND register of recognised sponsors, so it covers employers that hire from outside the EU.",
};

export default function Page() {
  return (
    <Shell active="companies" hero={HERO}>
      <CompanyTable />
    </Shell>
  );
}
