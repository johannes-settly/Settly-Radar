import type { Metadata } from "next";
import { Suspense } from "react";
import { Instrument_Sans, Roboto, Roboto_Mono } from "next/font/google";
import { Sidebar } from "@/components/shell";
import { loadTables } from "@/lib/db";
import { latestRun } from "@/lib/queries";
import { date } from "@/lib/format";
import "./globals.css";

const instrument = Instrument_Sans({ variable: "--font-instrument-sans", subsets: ["latin"], weight: ["500", "600"] });
const roboto = Roboto({ variable: "--font-roboto", subsets: ["latin"], weight: ["400", "500"] });
const robotoMono = Roboto_Mono({ variable: "--font-roboto-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: { default: "Radar", template: "%s · Radar" },
  description: "Settly Radar: which companies to contact this week, and why",
};

async function SourceStatus() {
  const { source, tables, error } = await loadTables();
  const run = latestRun(tables);
  const label = source === "supabase" ? (error ? "Supabase error" : "Supabase") : source === "local" ? "Local files" : "No data";
  return (
    <div className="grid gap-1 text-[12px] text-ink-3">
      <span className="flex items-center gap-2">
        <span aria-hidden className={source === "supabase" && !error ? "size-1.5 rounded-full bg-forest" : "size-1.5 rounded-full bg-amber"} />
        {label}
      </span>
      {run ? <span className="font-mono text-[11px]">Run {date(run.week_of)}, {run.rules}</span> : null}
    </div>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${instrument.variable} ${roboto.variable} ${robotoMono.variable} antialiased`}>
      <body className="min-h-dvh">
        <div className="mx-auto grid max-w-[1560px] grid-cols-[minmax(0,1fr)] lg:grid-cols-[232px_minmax(0,1fr)]">
          <Suspense fallback={<div className="hidden lg:block" />}>
            <Sidebar
              footer={
                <Suspense fallback={<span className="text-[12px] text-ink-4">Checking data…</span>}>
                  <SourceStatus />
                </Suspense>
              }
            />
          </Suspense>
          <main className="min-w-0 px-4 pt-4 pb-16 sm:px-6 lg:px-8 lg:pt-7">{children}</main>
        </div>
      </body>
    </html>
  );
}
