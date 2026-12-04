import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, CompanyLink, PageHeader, Stat } from "@/components/ledger";
import { NoData } from "@/components/no-data";
import { loadTables } from "@/lib/db";
import { date, num, plural, shortName } from "@/lib/format";
import { accounts, latestRun } from "@/lib/queries";
import type { ExclusionReason } from "@/lib/types";

export const metadata: Metadata = { title: "Exclusions" };

const REASONS: [ExclusionReason, string, string][] = [
  ["customer", "Customers", "Already pay Settly"],
  ["open_deal", "Open deals", "A HubSpot deal is in progress"],
  ["partner", "Partners", "Relocation and HR partners"],
  ["amplemarket_list", "In Amplemarket", "Already in a running sequence"],
  ["no_sponsor", "Not a sponsor", "Not on the IND register"],
  ["manual", "Manual", "Taken out by hand"],
];

export default function Page() {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-[14px] bg-white/60" />}>
      <Exclusions />
    </Suspense>
  );
}

async function Exclusions() {
  const loaded = await loadTables();
  const t = loaded.tables;
  const run = latestRun(t);
  if (!run || loaded.error) return <NoData loaded={loaded} />;
  const companies = new Map(t.companies.map((c) => [c.id, c]));
  const all = accounts(t, run);
  const cooldown = all.filter((a) => a.status === "cooldown").sort((a, b) => (a.company.cooldown_until ?? "9").localeCompare(b.company.cooldown_until ?? "9"));
  const attempts = all.filter((a) => a.status === "attempt");
  const name = (id: string | null, domain: string | null) => (id ? shortName(companies.get(id)?.name ?? id) : (domain ?? "Unknown"));

  return (
    <div className="grid gap-5">
      <PageHeader title="Exclusions" note={`Who stays off the Monday list, and when they come back. Run of ${date(run.week_of)}.`} />

      <Card>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          <Stat label="Excluded" value={num(t.exclusions.length)} sub="Customers, deals, partners" />
          <Stat label="In cooldown" value={num(cooldown.length)} sub="Contacted recently" />
          <Stat label="Attempt running" value={num(attempts.length)} sub="Sequence in progress" />
          <Stat label="Back next 4 weeks" value={num(cooldown.filter((a) => a.company.cooldown_until && daysUntil(run.week_of, a.company.cooldown_until) <= 28).length)} sub="Cooldown ends" />
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Coming back" note="Cooldown ends soonest first.">
          {cooldown.length ? (
            <ul className="divide-y divide-row">
              {cooldown.map((a) => (
                <li key={a.company_id} className="flex items-center justify-between gap-3 py-2">
                  <CompanyLink id={a.company_id} name={shortName(a.company.name)} sub={a.reason ?? undefined} />
                  <span className="shrink-0 text-right">
                    <span className="block font-mono text-[12px]">{a.company.cooldown_until ? date(a.company.cooldown_until) : "n/a"}</span>
                    {a.company.cooldown_until ? <span className="block text-[11px] text-ink-3">in {plural(Math.max(0, daysUntil(run.week_of, a.company.cooldown_until)), "day")}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-ink-3">Nobody in cooldown.</p>
          )}
        </Card>

        <Card title="Attempt running" note="Comes back when the sequence ends without a reply.">
          {attempts.length ? (
            <ul className="divide-y divide-row">
              {attempts.map((a) => (
                <li key={a.company_id} className="py-2">
                  <CompanyLink id={a.company_id} name={shortName(a.company.name)} sub={a.reason ?? undefined} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-ink-3">No attempts running.</p>
          )}
        </Card>
      </div>

      {REASONS.map(([reason, title, note]) => {
        const rows = t.exclusions.filter((e) => e.reason === reason);
        if (!rows.length) return null;
        return (
          <Card key={reason} title={`${title} (${num(rows.length)})`} note={note}>
            <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
              {rows
                .sort((a, b) => name(a.company_id, a.domain).localeCompare(name(b.company_id, b.domain)))
                .map((e) => (
                  <li key={e.id} className="border-b border-row py-2">
                    {e.company_id ? <CompanyLink id={e.company_id} name={name(e.company_id, e.domain)} sub={e.detail ?? undefined} /> : <span className="text-[13px]">{name(null, e.domain)}</span>}
                  </li>
                ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}

function daysUntil(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}
